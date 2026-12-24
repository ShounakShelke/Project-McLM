import type { Paper, Track } from '../types';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'for', 'with', 'about', 'from', 'into',
  'of', 'in', 'on', 'at', 'by', 'to', 'is', 'are', 'was', 'were', 'be', 'been',
  'show', 'me', 'find', 'search', 'list', 'give', 'all', 'any', 'that', 'this',
  'paper', 'papers', 'research', 'using', 'based', 'how', 'what', 'which',
]);

const SYNONYM_MAP: Record<string, string[]> = {
  uq: ['uncertainty', 'entropy', 'margin', 'logit', 'confidence'],
  uncertainty: ['uq', 'entropy', 'margin', 'logit', 'calibration'],
  hallucination: ['halluc', 'confabulat', 'factual', 'truthful', 'faithfulness'],
  hallucinations: ['halluc', 'confabulat', 'factual', 'truthful'],
  kg: ['knowledge graph', 'neo4j', 'triple', 'graph'],
  rag: ['retrieval', 'grounded', 'context'],
  nli: ['entailment', 'contradiction', 'deberta', 'cross-encoder'],
  llm: ['language model', 'slm', 'qwen', 'llama', 'gpt'],
  vlm: ['multimodal', 'vision', 'clip', 'llava', 'vit'],
  quantized: ['4-bit', 'nf4', 'int4', 'gguf', 'quantiz'],
  quantization: ['4-bit', 'nf4', 'int4', 'gguf', 'quantiz'],
  eval: ['benchmark', 'auroc', 'f1', 'metric', 'halueval', 'hallulens', 'truthfulqa'],
  evaluation: ['benchmark', 'auroc', 'f1', 'metric', 'halueval', 'hallulens'],
  latency: ['ms', 'speed', 'runtime', 'overhead', 'fast', 'lightweight'],
  verify: ['verif', 'checker', 'factselfcheck', 'minicheck', 'alignscore'],
  verification: ['verif', 'checker', 'factselfcheck', 'minicheck', 'alignscore'],
  attention: ['transformer', 'softmax', 'rope', 'flashattention', 'differential'],
  lora: ['peft', 'low-rank', 'fine-tuning', 'adapter'],
};

function simpleStem(word: string): string {
  if (word.length <= 4) return word;
  return word
    .replace(/(ations|ation|izing|ities|ments|ment|ings|ing|ness|able|ible|ised|ized|ers|ies|ed|es|s)$/, '')
    .trim() || word;
}

export function tokenizeNlpQuery(raw: string): string[] {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9\-_.\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  if (cleaned.length === 0) {
    return raw
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return Array.from(new Set(cleaned));
}

function buildSearchCorpus(paper: Paper, track?: Track): { title: string; primary: string; full: string } {
  const runText = (paper.benchmark?.runs || [])
    .map((r) => `${r.name || ''} ${r.notes || ''} ${r.auroc_mean ?? ''} ${r.f1_mean ?? ''}`)
    .join(' ');
  const linkText = (paper.links || []).map((l) => `${l.label} ${l.url}`).join(' ');

  const title = `${paper.code || ''} ${paper.title || ''}`.toLowerCase();
  const primary = [
    paper.status,
    paper.targetVenue,
    paper.bucket,
    paper.authors,
    paper.year,
    paper.benchmarkName,
    paper.coreSignal,
    paper.externalKb,
    paper.computeAccess,
    paper.mainMetric,
    paper.bibtexKey,
    track?.name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  const full = [
    title,
    primary,
    paper.datasetNotes,
    paper.methodologyNotes,
    paper.datasetsUsed,
    paper.keyLimitation,
    paper.researchGap,
    paper.paperUrl,
    paper.benchmarkUrl,
    paper.benchmark?.dataset,
    paper.benchmark?.model,
    paper.benchmark?.verifier,
    paper.benchmark?.notes,
    track?.description,
    runText,
    linkText,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return { title, primary, full };
}

export function filterAndRankPapersNlp(
  papers: Paper[],
  query: string,
  trackMap: Map<string, Track>
): { papers: Paper[]; matchedTerms: string[] } {
  const trimmed = query.trim();
  if (!trimmed) {
    return {
      papers: [...papers].sort((a, b) =>
        (a.code || a.title || '').localeCompare(b.code || b.title || '', undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      ),
      matchedTerms: [],
    };
  }

  const lowerQuery = trimmed.toLowerCase();
  const tokens = tokenizeNlpQuery(trimmed);

  const scored: Array<{ paper: Paper; score: number }> = [];

  for (const paper of papers) {
    const corpus = buildSearchCorpus(paper, trackMap.get(paper.trackId));
    let score = 0;

    // Exact phrase boost
    if (corpus.title.includes(lowerQuery)) score += 24;
    else if (corpus.full.includes(lowerQuery)) score += 12;

    let tokenHits = 0;
    for (const token of tokens) {
      const stem = simpleStem(token);
      const synonyms = SYNONYM_MAP[token] || SYNONYM_MAP[stem] || [];
      let matchedThisToken = false;

      if (corpus.title.includes(token)) {
        score += 10;
        matchedThisToken = true;
      } else if (stem.length >= 3 && corpus.title.includes(stem)) {
        score += 7;
        matchedThisToken = true;
      }

      if (corpus.primary.includes(token)) {
        score += 6;
        matchedThisToken = true;
      } else if (stem.length >= 3 && corpus.primary.includes(stem)) {
        score += 4;
        matchedThisToken = true;
      }

      if (!matchedThisToken && corpus.full.includes(token)) {
        score += 4;
        matchedThisToken = true;
      } else if (!matchedThisToken && stem.length >= 3 && corpus.full.includes(stem)) {
        score += 2.5;
        matchedThisToken = true;
      }

      if (!matchedThisToken) {
        for (const syn of synonyms) {
          if (corpus.full.includes(syn)) {
            score += 2;
            matchedThisToken = true;
            break;
          }
        }
      }

      if (matchedThisToken) tokenHits++;
    }

    // Require strong match coverage when user gives multiple keywords
    const minRequired = tokens.length <= 2 ? 1 : Math.ceil(tokens.length * 0.5);
    if (score > 0 && tokenHits >= minRequired) {
      if (tokenHits === tokens.length) score += 6;
      scored.push({ paper, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return { papers: scored.map((s) => s.paper), matchedTerms: tokens };
}
