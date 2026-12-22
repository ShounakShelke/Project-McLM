# Literature Survey: Fact-Level Hallucination Detection, Uncertainty Estimation, and Knowledge-Grounded Verification in Large Language Models

**Author:** Shounak Shelke  
**Track:** Paper-1 (Track 1 — LLM Hallucinations)  
**Date:** December 22, 2026  
**Target Venue:** EMNLP / ACL Findings or Workshop

---

## 1. Introduction & Taxonomy of LLM Hallucinations

Large Language Models (LLMs) achieve remarkable fluency across question answering, summarization, and dialogue, yet they remain fundamentally prone to **hallucination**—generating plausible text that contradicts source context or real-world facts. Learning-theoretic analyses demonstrate that hallucination is an innate limitation of computable language models rather than a transient training artifact (Xu et al., 2024), making lightweight runtime **hallucination detection and fact-level verification** essential for trustworthy deployment.

Recent comprehensive surveys converge on two complementary taxonomies:
1. **Intrinsic vs. Extrinsic Hallucinations** (Bang et al., 2025; Alansari & Luqman, 2025): *Intrinsic* hallucinations directly contradict or distort the provided input context (e.g., RAG passages or source documents), whereas *extrinsic* hallucinations fabricate claims ungrounded in either the prompt or the model's training corpus. Crucially, **HalluLens** (Bang et al., 2025) disentangles *hallucination* (inconsistency with input/training knowledge) from *factuality* (alignment with an external, time-evolving world oracle).
2. **Factuality vs. Faithfulness Hallucinations** (Huang et al., 2025; Zhang et al., 2025): *Factuality* hallucinations split into factual contradiction and fabrication, while *faithfulness* hallucinations cover instruction, context, and logical inconsistencies.

Detection paradigms divide cleanly by **model access** and **grounding**:
- **Black-box (Sampling-only):** Requires only generated text (e.g., SelfCheckGPT, FactSelfCheck).
- **Grey-box (Logit/Token-level):** Exploits next-token probability distributions—predictive entropy and top-2 logit margin—during a single greedy pass (e.g., SAR, token-semantic hybrids).
- **White-box (Internal states):** Probes hidden activations or Sparse Autoencoders (e.g., INSIDE, Semantic Entropy Probes, HalluSAE, RAGLens).
- **Knowledge / NLI-Grounded:** Verifies claims against source context, Wikipedia, web search, or Knowledge Graphs (e.g., MiniCheck, AlignScore, GraphEval, KG-Guard).

---

## 2. Comparative Analysis of Detection Paradigms

### 2.1 Self-Consistency & Fact-Level Decomposition
Sentence- and passage-level sampling methods such as **SelfCheckGPT** (Manakul et al., 2023) detect hallucinations by measuring disagreement across $K$ stochastic generations. While resource-free, sentence-level scoring cannot localize which specific claim inside a sentence is false. To achieve finer granularity, **FActScore** (Min et al., 2023), **SAFE** (Wei et al., 2024), and **VeriScore** (Song et al., 2024) decompose responses into atomic facts and verify each against Wikipedia or Google Search. **VeriFastScore** (Rajendhran et al., 2025) distills this multi-step pipeline into a single-pass verifier to reduce API latency.

Moving from atomic sentences to structured triples, **FactSelfCheck** (Sawczyn et al., 2025) represents responses as `(head, relation, tail)` Knowledge Graph triples and checks fact-level consistency across stochastic samples without external retrieval, improving downstream factual correction by +35% vs. +8% for sentence-level SelfCheckGPT. Similarly, **RefChecker** (Hu et al., 2024) evaluates claim triplets against reference contexts. However, **DecompScore** (Wanner et al., 2024) and our own Day 1 forensic audit on `HaluEval-QA-500` demonstrate a critical failure mode: naive rule-based or uncalibrated triple extraction collapses on short entity spans (`< 3` words), inverting consistency rankings (`AUROC = 0.3905`) when candidate answers differ stylistically from full-sentence LLM samples.

### 2.2 Uncertainty Estimation & Internal-State Probes
Uncertainty quantification (UQ) offers a principled alternative to pure text matching (Shorinwa et al., 2024). **Semantic Entropy** (Farquhar et al., 2024) clusters $K$ stochastic answers via bidirectional NLI equivalence before computing entropy, preventing surface paraphrases from inflating uncertainty. **Kernel Language Entropy (KLE)** (Nikitin et al., 2024) generalizes hard semantic clusters using Von Neumann entropy over semantic similarity kernels. **SAR** (Duan et al., 2024) improves token-level entropy by re-weighting tokens according to semantic relevance.

To eliminate multi-sampling latency, white-box methods such as **Semantic Entropy Probes** (Kossen et al., 2024), **INSIDE / EigenScore** (Chen et al., 2024), and Sparse Autoencoder monitors like **HalluSAE** (2026) and **RAGLens** (2025) inspect residual-stream activations directly. Yet recent 2026 head-to-head benchmarks on 4-bit quantized 7B–8B open models (`arXiv:2606.02628`) reveal that pure self-consistency and EigenScore degrade severely under paired-label QA protocols, whereas **complementary token-to-semantic fusion** (`arXiv:2609.02679`) achieves stronger robustness.

### 2.3 Lightweight NLI & Knowledge-Graph Grounded Verification
When grounding context is available, specialized cross-encoder verifiers dramatically outperform heavy LLM judges on cost-efficiency. **SummaC** (Laban et al., 2022) resolves document-vs-sentence granularity mismatch via sentence-pair NLI matrices. **AlignScore** (Zha et al., 2023) unifies NLI, QA, and fact-verification into a 355M RoBERTa alignment model. **MiniCheck** (Tang et al., 2024) trains 400M–770M verifiers on synthetic grounding data to match GPT-4 accuracy at 400× lower cost.

Graph-structured verifiers such as **GraphEval** (Sansford et al., 2024) and **KG-Guard** (2026) extract triples and verify them against source context or KGs via NLI, while **VerifyRAG** (2026) fuses MiniLM cosine similarity with `cross-encoder/nli-deberta-v3-small` within 2.8 GB VRAM on a Colab T4. Critically, however, almost all lightweight NLI/KG verifiers ignore **generator-side token uncertainty** (greedy entropy and top-2 logit margin), leaving them blind when a fluent hallucination closely paraphrases context entities.

### 2.4 Benchmarks & Evaluation Pitfalls
Early benchmarks such as **TruthfulQA** (Lin et al., 2022) and **HaluEval** (Li et al., 2023) catalyzed detection research, while **FELM** (Chen et al., 2023) introduced multi-domain segment-level annotations. However, static synthetic datasets suffer from contamination and **severe length/format shortcuts** (e.g., truthful spans averaging 2.25 words vs. 11.29 words for synthetic hallucinations in `HaluEval-QA-500`, plus subtle label noise). Modern benchmarks address this directly: **RAGTruth** (Niu et al., 2024) provides 18,000 *naturally generated* word-level RAG hallucinations, **HalluLens** (Bang et al., 2025) introduces dynamic test-set generation separating intrinsic and extrinsic errors, and **KGHaluBench** (2026) leverages Wikidata (118M entities) for dynamic knowledge-boundary probing.

---

## 3. Synthesis Table Across Representative Methods

| Method | Bucket | Granularity | Access | Ext. KB | Latency Cost | Primary Limitation |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **SelfCheckGPT** (2023) | Self-Consistency | Sentence | Black-box | No | High (`5–20` gens) | Coarse granularity; fails on confident errors |
| **FactSelfCheck** (2025) | Self-Consistency | Triple `(s,r,o)` | Black-box | No | Med-High (`1+K`) | Collapses on short spans without verbalization |
| **FActScore / SAFE** (2023/24) | Fact-Level | Atomic Claim | Black-box | Wiki/Web | Very High | Heavy API/search cost; not real-time |
| **Semantic Entropy** (2024) | Uncertainty | Response | Grey/Black | No | High (`K` + `K²` NLI) | Expensive pairwise NLI; no context grounding |
| **INSIDE / SEPs** (2024) | Internal State | Hidden Layer | White-box | No | Low–High | Model-specific probes; poor paired-QA transfer |
| **MiniCheck / AlignScore** (2023/24) | NLI Grounded | Sentence | Black-box | Context | Very Low | Blind to generator token uncertainty |
| **GraphEval / VerifyRAG** (2024/26) | KG + NLI | Triple / Sent | Black-box | Context/KG | Low–Med | Fixed heuristics; no logit-margin fusion |
| **Proposed Paper-1 (Ours)** | **Hybrid Fusion** | **Verbalized Triple + Token** | **Grey-box** | **Context / KG** | **Low (+3.8 ms)** | *Under active validation across multi-datasets & LLMs* |

---

## 4. Open Research Gaps Driving Paper-1

Synthesizing these 37 works highlights three decisive gaps directly motivating our Semester VIII research:
1. **Unifying Grey-Box Uncertainty with Fact-Level Grounding at Low Latency:** Prior works treat token uncertainty (entropy/margin) and context/triple NLI verification separately. Fusing free greedy logit signals (`output_scores=True`) with lightweight DeBERTa NLI adds negligible overhead (`+3.76 ms`) while capturing complementary failure modes.
2. **Eliminating Decomposition & Length-Shortcut Collapse on Paired QA Benchmarks:** Rule-based triple extractors shatter short truthful spans (`is_stated` bug), and supervised verifiers silently exploit dataset length asymmetry (`1-triple_cos = -1.0427`). Length-controlled verbalization and cross-dataset zero-shot evaluation (HaluEval → RAGTruth → HalluLens) are urgently needed.
3. **Calibrated Verification for Quantized Small LLMs (1.5B–8B, 4-bit NF4):** Most factuality frameworks assume GPT-4-class judges; systematic multi-seed evaluation on consumer-GPU 4-bit SLMs (`Qwen2.5-1.5B/7B`, `Llama-3.2-3B`, `Mistral-7B`) remains underexplored.

---

## 5. Key References

- Alansari, A., & Luqman, H. (2025). *Large Language Models Hallucination: A Comprehensive Survey*. arXiv:2510.06265.
- Bang, Y., Ji, Z., Schelten, A., et al. (2025). *HalluLens: LLM Hallucination Benchmark*. ACL 2025.
- Chen, C., et al. (2024). *INSIDE: LLMs' Internal States Retain the Power of Hallucination Detection*. ICLR 2024.
- Chen, S., et al. (2023). *FELM: Benchmarking Factuality Evaluation of Large Language Models*. NeurIPS 2023.
- Dmonte, A., et al. (2025). *Claim Verification in the Age of Large Language Models: A Survey*. arXiv:2408.14317.
- Duan, J., et al. (2024). *Shifting Attention to Relevance: Towards the Uncertainty Estimation of LLMs*. ACL 2024.
- Farquhar, S., Kossen, J., Kuhn, L., & Gal, Y. (2024). *Detecting hallucinations in large language models using semantic entropy*. Nature, 630, 625–630.
- Hu, X., et al. (2024). *RefChecker: Reference-based Fine-grained Hallucination Checker and Benchmark for LLMs*. arXiv:2405.14486.
- Huang, L., et al. (2025). *A Survey on Hallucination in Large Language Models: Principles, Taxonomy, Challenges, and Open Questions*. ACM TOIS, 43(2).
- Kossen, J., et al. (2024). *Semantic Entropy Probes: Robust and Cheap Hallucination Detection in LLMs*. arXiv:2406.15927.
- Laban, P., et al. (2022). *SummaC: Re-Visiting NLI-based Models for Inconsistency Detection in Summarization*. TACL, 10.
- Li, J., et al. (2023). *HaluEval: A Large-Scale Hallucination Evaluation Benchmark for LLMs*. EMNLP 2023.
- Lin, S., Hilton, J., & Evans, O. (2022). *TruthfulQA: Measuring How Models Mimic Human Falsehoods*. ACL 2022.
- Manakul, P., Liusie, A., & Gales, M. J. F. (2023). *SelfCheckGPT: Zero-Resource Black-Box Hallucination Detection for Generative LLMs*. EMNLP 2023.
- Min, S., et al. (2023). *FActScore: Fine-grained Atomic Evaluation of Factual Precision in Long Form Text Generation*. EMNLP 2023.
- Nikitin, A., et al. (2024). *Kernel Language Entropy: Fine-grained Uncertainty Quantification for LLMs from Semantic Similarities*. NeurIPS 2024.
- Niu, C., et al. (2024). *RAGTruth: A Hallucination Corpus for Developing Trustworthy Retrieval-Augmented Language Models*. ACL 2024.
- Sansford, H., et al. (2024). *GraphEval: A Knowledge-Graph Based LLM Hallucination Evaluation Framework*. KDD KiL Workshop 2024.
- Sawczyn, A., Binkowski, J., Janiak, D., Gabrys, B., & Kajdanowicz, T. (2025). *FactSelfCheck: Fact-Level Black-Box Hallucination Detection for LLMs*. arXiv:2503.17229.
- Shorinwa, O., et al. (2024). *A Survey on Uncertainty Quantification of Large Language Models*. arXiv:2412.05563.
- Song, Y., et al. (2024). *VeriScore: Evaluating the Factuality of Verifiable Claims in Long-Form Text Generation*. EMNLP Findings 2024.
- Tang, L., Laban, P., & Durrett, G. (2024). *MiniCheck: Efficient Fact-Checking of LLMs on Grounding Documents*. EMNLP 2024.
- Wei, J., et al. (2024). *Long-form Factuality in Large Language Models (SAFE)*. NeurIPS 2024.
- Xu, Z., Jain, S., & Kankanhalli, M. (2024). *Hallucination is Inevitable: An Innate Limitation of Large Language Models*. arXiv:2401.11817.
- Zha, Y., Yang, Y., Li, R., & Hu, Z. (2023). *AlignScore: Evaluating Factual Consistency with a Unified Alignment Function*. ACL 2023.
- Zhang, Y., et al. (2025). *Siren's Song in the AI Ocean: A Survey on Hallucination in Large Language Models*. Computational Linguistics, 51(4).
