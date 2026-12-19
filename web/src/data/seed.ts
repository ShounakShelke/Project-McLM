import type { WorkspaceData } from '../types';

export const STARTER_TAGS: string[] = [];

const REPO_BASE = 'https://github.com/ShounakShelke/Project-McLM';
const COLAB_BASE =
  'https://colab.research.google.com/github/ShounakShelke/Project-McLM/blob/main';

function t3Links(paperCode: string, slug: string, paperUrl: string, venueLabel: string) {
  const nbPath = `notebooks/track-3/${paperCode}_${slug}.ipynb`;
  return {
    repoUrl: `${REPO_BASE}/tree/main/notebooks/track-3`,
    colabUrl: `${COLAB_BASE}/${nbPath}`,
    driveUrl: '',
    githubUrl: `${REPO_BASE}/blob/main/${nbPath}`,
    overleafUrl: '',
    links: [
      {
        id: `link-${paperCode.toLowerCase()}-paper`,
        label: `Paper (${venueLabel})`,
        url: paperUrl,
      },
      {
        id: `link-${paperCode.toLowerCase()}-nb`,
        label: `Colab Notebook (${paperCode}_${slug}.ipynb)`,
        url: `${REPO_BASE}/blob/main/${nbPath}`,
      },
    ],
  };
}

export function createStarterSeed(): WorkspaceData {
  const now = new Date().toISOString();

  return {
    tracks: [
      {
        id: 'track-1',
        name: 'Track 1 — LLM Hallucinations',
        description:
          'Active primary research track: resurrecting FactSelfCheck baseline, dataset auditing (HaluEval / TruthfulQA), and hybrid logit-entropy + DeBERTa verification.',
        isActive: true,
        order: 1,
        createdAt: now,
      },
      {
        id: 'track-2',
        name: 'Track 2 — LLM + Knowledge Graphs',
        description:
          'Starter track exploring structured KG grounding and bidirectional LLM–KG symbiosis for factual reasoning.',
        isActive: false,
        order: 2,
        createdAt: now,
      },
      {
        id: 'track-3',
        name: 'Track 3 — Transformer & Attention Core',
        description:
          'A structured, first-principles research track covering the mathematical, architectural, and algorithmic breakthroughs that shaped modern AI—from Backpropagation, ResNet, and Word2Vec to Attention, Transformers, FlashAttention, LoRA, MoE, Differential Transformer, and Vision-Language Models (ViT, CLIP, LLaVA, DPO).',
        isActive: false,
        order: 3,
        createdAt: now,
      },
    ],
    papers: [
      {
        id: 'track1-paper1',
        trackId: 'track-1',
        code: 'Paper-1',
        title: 'FactSelfCheck & Lightweight Hallucination Auditing',
        status: 'Resurrecting Baseline',
        targetVenue: 'EMNLP / ACL Findings / Workshop (Target)',
        paperUrl: 'https://www.arxiv.org/pdf/2503.17229v1',
        benchmarkName: 'HalluLens',
        benchmarkUrl: 'https://aclanthology.org/2025.acl-long.1176/',
        repoUrl: '',
        colabUrl: 'https://colab.research.google.com/',
        driveUrl: 'https://drive.google.com/drive/my-drive',
        githubUrl: '',
        overleafUrl: 'https://www.overleaf.com/',
        datasetNotes:
          'HaluEval-QA-500 (Raw vs Audited) & TruthfulQA deterministic slice. Mod A removes duplicates, malformed prompts, and noisy labels into audited_eval.jsonl. Drive path: /content/drive/MyDrive/McLM_Research/track1/.',
        methodologyNotes:
          'Step 1: Resurrect FactSelfCheck using Qwen/Qwen2.5-1.5B-Instruct (4-bit NF4 on Colab T4) with 1 greedy + 3 stochastic (temp=0.7) generations, atomic (subject, relation, object) triple decomposition, and MiniLM-L6-v2 + NLI entailment scoring.\nStep 2 (Mod B): Extract token-level predictive entropy & top-2 logit margin during greedy decoding and fuse with triple-consistency + DeBERTa-v3-small via 5-fold CV logistic verifier across seeds [42, 101, 2026].',
        links: [
          {
            id: 'link-hallulens',
            label: 'HalluLens Benchmark (ACL 2025)',
            url: 'https://aclanthology.org/2025.acl-long.1176/',
          },
          {
            id: 'link-survey-t1',
            label: 'Comprehensive Hallucination Survey',
            url: 'https://arxiv.org/abs/2510.06265',
          },
        ],
        benchmark: {
          paper_id: 'track1-paper1',
          dataset: 'HaluEval-QA-500 (Raw vs Audited)',
          seeds: [42, 101, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 'track2-paper1',
        trackId: 'track-2',
        code: 'Paper-1',
        title: 'Towards LLM-KG Symbiosis',
        status: 'Literature Review',
        targetVenue: '',
        paperUrl: 'https://arxiv.org/html/2612.01543v1',
        benchmarkName: '',
        benchmarkUrl: '',
        repoUrl: `${REPO_BASE}/tree/main/notebooks`,
        colabUrl: `${COLAB_BASE}/notebooks/13_llm_kg_symbiosis.ipynb`,
        driveUrl: '',
        githubUrl: `${REPO_BASE}/blob/main/notebooks/13_llm_kg_symbiosis.ipynb`,
        overleafUrl: '',
        datasetNotes: '',
        methodologyNotes: '',
        links: [
          {
            id: 'link-track2-nb',
            label: 'Testing Notebook (13_llm_kg_symbiosis.ipynb)',
            url: `${REPO_BASE}/blob/main/notebooks/13_llm_kg_symbiosis.ipynb`,
          },
        ],
        benchmark: {
          paper_id: 'track2-paper1',
          dataset: '',
          seeds: [],
          runs: [],
        },
        updatedAt: now,
      },
      // ============================================================
      // Track 3 — Phase A: Core Deep Learning & Optimization (T3-P01 to T3-P06)
      // ============================================================
      {
        id: 't3-p01',
        trackId: 'track-3',
        code: 'T3-P01',
        title: 'Learning Representations by Back-Propagating Errors',
        status: 'Literature Review',
        targetVenue: 'Nature 1986',
        paperUrl: 'https://www.nature.com/articles/323533a0',
        benchmarkName: 'XOR & Family-Tree Relational Learning',
        benchmarkUrl: 'https://www.nature.com/articles/323533a0',
        ...t3Links('T3-P01', 'backprop', 'https://www.nature.com/articles/323533a0', 'Nature 1986'),
        datasetNotes:
          'Synthetic non-linearly separable boolean tasks (XOR, N-bit parity) used to prove hidden-layer representation learning where single-layer perceptrons fail.',
        methodologyNotes:
          'Phase A: Core Deep Learning & Optimization.\nChain-rule gradient propagation through multi-layer perceptrons (MLPs) with sigmoid activations. Ablate learning rate, momentum term (α), and hidden unit count.',
        benchmark: {
          paper_id: 't3-p01',
          dataset: 'Synthetic XOR & Parity-N',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p02',
        trackId: 'track-3',
        code: 'T3-P02',
        title: 'ImageNet Classification with Deep Convolutional Neural Networks (AlexNet)',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2012',
        paperUrl:
          'https://papers.nips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html',
        benchmarkName: 'ImageNet ILSVRC-2012 (Colab Proxy: CIFAR-10)',
        benchmarkUrl: 'https://www.image-net.org/challenges/LSVRC/2012/',
        ...t3Links(
          'T3-P02',
          'alexnet',
          'https://papers.nips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html',
          'NeurIPS 2012'
        ),
        datasetNotes:
          '1.2M training images across 1,000 classes (scaled to CIFAR-10 50k/10k split for fast Colab reproduction). Data augmentation via random crops and horizontal flips.',
        methodologyNotes:
          'Phase A: Core Deep Learning & Optimization.\nDeep CNN with ReLU non-linearities, overlapping max-pooling, Local Response Normalization (LRN), and Dropout. Ablate ReLU vs. Tanh convergence speed.',
        benchmark: {
          paper_id: 't3-p02',
          dataset: 'CIFAR-10 (Mini-AlexNet)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p03',
        trackId: 'track-3',
        code: 'T3-P03',
        title: 'Dropout: A Simple Way to Prevent Neural Networks from Overfitting',
        status: 'Literature Review',
        targetVenue: 'JMLR 2014',
        paperUrl: 'https://jmlr.org/papers/v15/srivastava14a.html',
        benchmarkName: 'MNIST / CIFAR-10 Regularization Benchmark',
        benchmarkUrl: 'https://www.cs.toronto.edu/~kriz/cifar.html',
        ...t3Links('T3-P03', 'dropout', 'https://jmlr.org/papers/v15/srivastava14a.html', 'JMLR 2014'),
        datasetNotes:
          'Standard vision classification datasets with intentionally over-parameterized MLPs/CNNs to induce overfitting and measure generalization gap.',
        methodologyNotes:
          'Phase A: Core Deep Learning & Optimization.\nBernoulli masking (p ∈ {0.0, 0.2, 0.5, 0.7}) during training with inverted scaling at inference. Ablate train vs. validation loss gap across dropout rates.',
        benchmark: {
          paper_id: 't3-p03',
          dataset: 'Fashion-MNIST / CIFAR-10',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p04',
        trackId: 'track-3',
        code: 'T3-P04',
        title: 'Adam: A Method for Stochastic Optimization',
        status: 'Literature Review',
        targetVenue: 'ICLR 2015',
        paperUrl: 'https://arxiv.org/abs/1412.6980',
        benchmarkName: 'MNIST / CIFAR-10 Optimization Convergence',
        benchmarkUrl: 'https://arxiv.org/abs/1412.6980',
        ...t3Links('T3-P04', 'adam', 'https://arxiv.org/abs/1412.6980', 'ICLR 2015'),
        datasetNotes:
          'Non-convex loss surfaces and noisy mini-batch vision classification to test adaptive moment estimation stability.',
        methodologyNotes:
          'Phase A: Core Deep Learning & Optimization.\nFirst (m_t) and second (v_t) raw moment estimates with bias correction (m̂_t, v̂_t). Ablate SGD vs. SGD+Momentum vs. RMSProp vs. Adam vs. AdamW.',
        benchmark: {
          paper_id: 't3-p04',
          dataset: 'CIFAR-10 & Rosenbrock Surface',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p05',
        trackId: 'track-3',
        code: 'T3-P05',
        title: 'Batch Normalization: Accelerating Deep Network Training',
        status: 'Literature Review',
        targetVenue: 'ICML 2015',
        paperUrl: 'https://arxiv.org/abs/1502.03167',
        benchmarkName: 'ImageNet / CIFAR-10 Training Stability',
        benchmarkUrl: 'https://www.cs.toronto.edu/~kriz/cifar.html',
        ...t3Links('T3-P05', 'batch_norm', 'https://arxiv.org/abs/1502.03167', 'ICML 2015'),
        datasetNotes:
          'Mini-batch distribution shifts tracked across intermediate layers on CIFAR-10.',
        methodologyNotes:
          'Phase A: Core Deep Learning & Optimization.\nPer-channel mini-batch mean/variance normalization with learnable affine parameters (γ, β). Ablate with vs. without BatchNorm at high learning rates.',
        benchmark: {
          paper_id: 't3-p05',
          dataset: 'CIFAR-10 (Deep CNN)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p06',
        trackId: 'track-3',
        code: 'T3-P06',
        title: 'Deep Residual Learning for Image Recognition (ResNet)',
        status: 'Literature Review',
        targetVenue: 'CVPR 2016',
        paperUrl: 'https://arxiv.org/abs/1512.03385',
        benchmarkName: 'ImageNet / CIFAR-10 Depth Degradation',
        benchmarkUrl: 'https://paperswithcode.com/sota/image-classification-on-cifar-10',
        ...t3Links('T3-P06', 'resnet', 'https://arxiv.org/abs/1512.03385', 'CVPR 2016'),
        datasetNotes:
          "CIFAR-10 50k train / 10k test split used in the original paper's Section 4.2 to prove the degradation problem in deep plain networks.",
        methodologyNotes:
          'Phase A: Core Deep Learning & Optimization.\nIdentity shortcut connections y = F(x, {W_i}) + x. Ablate Plain-20 vs. ResNet-20 training error and gradient norms across layers.',
        benchmark: {
          paper_id: 't3-p06',
          dataset: 'CIFAR-10 (Plain-20 vs ResNet-20)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      // ============================================================
      // Track 3 — Phase B: Embeddings, Sequences & The Birth of Attention (T3-P07 to T3-P10)
      // ============================================================
      {
        id: 't3-p07',
        trackId: 'track-3',
        code: 'T3-P07',
        title: 'Efficient Estimation of Word Representations in Vector Space (Word2Vec)',
        status: 'Literature Review',
        targetVenue: 'ICLR 2013',
        paperUrl: 'https://arxiv.org/abs/1301.3781',
        benchmarkName: 'Word Analogy & Semantic Similarity (Text8)',
        benchmarkUrl: 'http://mattmahoney.net/dc/textdata.html',
        ...t3Links('T3-P07', 'word2vec', 'https://arxiv.org/abs/1301.3781', 'ICLR 2013'),
        datasetNotes:
          'Unlabeled text corpus tokenized with subsampling of frequent words and vocabulary frequency cutoff.',
        methodologyNotes:
          'Phase B: Embeddings, Sequences & The Birth of Attention.\nSkip-Gram vs. CBOW architectures with Negative Sampling (SGNS). Ablate embedding dimension (d ∈ {32, 64, 128}) and context window size.',
        benchmark: {
          paper_id: 't3-p07',
          dataset: 'WikiText-2 / Text8 Subset',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p08',
        trackId: 'track-3',
        code: 'T3-P08',
        title: 'Sequence to Sequence Learning with Neural Networks (Seq2Seq)',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2014',
        paperUrl: 'https://arxiv.org/abs/1409.3215',
        benchmarkName: "WMT'14 En-Fr (Colab Proxy: Multi30k / Reversal)",
        benchmarkUrl: 'https://www.statmt.org/wmt14/',
        ...t3Links('T3-P08', 'seq2seq', 'https://arxiv.org/abs/1409.3215', 'NeurIPS 2014'),
        datasetNotes:
          'Parallel sentence pairs with variable sequence lengths to expose the fixed-size bottleneck vector limitation.',
        methodologyNotes:
          'Phase B: Embeddings, Sequences & The Birth of Attention.\nMulti-layer LSTM Encoder-Decoder. Ablate input sequence reversal trick and performance degradation as sentence length increases.',
        benchmark: {
          paper_id: 't3-p08',
          dataset: 'Multi30k En-De & Sequence Copy',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p09',
        trackId: 'track-3',
        code: 'T3-P09',
        title:
          'Neural Machine Translation by Jointly Learning to Align and Translate (Bahdanau Attention)',
        status: 'Literature Review',
        targetVenue: 'ICLR 2015',
        paperUrl: 'https://arxiv.org/abs/1409.0473',
        benchmarkName: "WMT'14 En-Fr (Colab Proxy: Multi30k En-De)",
        benchmarkUrl: 'https://www.statmt.org/wmt14/',
        ...t3Links(
          'T3-P09',
          'bahdanau_attention',
          'https://arxiv.org/abs/1409.0473',
          'ICLR 2015'
        ),
        datasetNotes:
          'Parallel translation pairs binned by sentence length (10, 20, 30+ tokens) to measure long-sequence BLEU retention.',
        methodologyNotes:
          'Phase B: Embeddings, Sequences & The Birth of Attention.\nBidirectional RNN encoder + additive (Bahdanau) alignment score e_ij = v_a^T tanh(W_a s_{i-1} + U_a h_j). Ablate Seq2Seq without attention vs. with Bahdanau attention + visualize attention alignment heatmaps.',
        benchmark: {
          paper_id: 't3-p09',
          dataset: 'Multi30k En-De',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p10',
        trackId: 'track-3',
        code: 'T3-P10',
        title: 'Layer Normalization',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2016 Workshop / arXiv',
        paperUrl: 'https://arxiv.org/abs/1607.06450',
        benchmarkName: 'Sequence Modeling Stability (TinyShakespeare)',
        benchmarkUrl: 'https://arxiv.org/abs/1607.06450',
        ...t3Links('T3-P10', 'layer_norm', 'https://arxiv.org/abs/1607.06450', 'NeurIPS 2016'),
        datasetNotes:
          'Variable-length sequential text data where BatchNorm fails due to batch-size dependence and sequence length variance.',
        methodologyNotes:
          'Phase B: Embeddings, Sequences & The Birth of Attention.\nPer-token feature normalization across the hidden dimension. Ablate Pre-LN vs. Post-LN vs. RMSNorm convergence and gradient stability.',
        benchmark: {
          paper_id: 't3-p10',
          dataset: 'TinyShakespeare',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      // ============================================================
      // Track 3 — Phase C: The Transformer Revolution & Modern LLMs (T3-P11 to T3-P20)
      // ============================================================
      {
        id: 't3-p11',
        trackId: 'track-3',
        code: 'T3-P11',
        title: 'Attention Is All You Need (The Transformer)',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2017',
        paperUrl: 'https://arxiv.org/abs/1706.03762',
        benchmarkName: 'WMT 2014 En-De / WikiText-2',
        benchmarkUrl: 'https://www.statmt.org/wmt14/',
        ...t3Links(
          'T3-P11',
          'attention_is_all_you_need',
          'https://arxiv.org/abs/1706.03762',
          'NeurIPS 2017'
        ),
        datasetNotes:
          'Character/BPE tokenized sequence modeling and translation datasets; audited for sequence length scaling and padding mask correctness.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nScaled Dot-Product Attention softmax(QK^T / sqrt(d_k))V, Multi-Head Attention, Sinusoidal Positional Encoding, and FFN blocks. Ablate scaling factor 1/sqrt(d_k), number of heads (h ∈ {1, 4, 8}), and positional encodings.',
        benchmark: {
          paper_id: 't3-p11',
          dataset: 'TinyShakespeare & Multi30k',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p12',
        trackId: 'track-3',
        code: 'T3-P12',
        title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
        status: 'Literature Review',
        targetVenue: 'NAACL 2019',
        paperUrl: 'https://arxiv.org/abs/1810.04805',
        benchmarkName: 'GLUE Benchmark (SST-2)',
        benchmarkUrl: 'https://gluebenchmark.com/',
        ...t3Links('T3-P12', 'bert', 'https://arxiv.org/abs/1810.04805', 'NAACL 2019'),
        datasetNotes:
          'Unlabeled text for 15% Masked Language Modeling (80% [MASK], 10% random, 10% unchanged) + GLUE SST-2 binary sentiment classification.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nEncoder-only bidirectional Transformer. Ablate unidirectional (causal) vs. bidirectional attention on classification accuracy and MLM perplexity.',
        benchmark: {
          paper_id: 't3-p12',
          dataset: 'WikiText-2 (MLM) + SST-2 (Fine-tune)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p13',
        trackId: 'track-3',
        code: 'T3-P13',
        title: 'Language Models are Few-Shot Learners (GPT-3)',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2020',
        paperUrl: 'https://arxiv.org/abs/2005.14165',
        benchmarkName: 'SuperGLUE / Few-Shot In-Context Learning',
        benchmarkUrl: 'https://super.gluebenchmark.com/',
        ...t3Links('T3-P13', 'gpt3', 'https://arxiv.org/abs/2005.14165', 'NeurIPS 2020'),
        datasetNotes:
          'Prompted evaluation sets testing zero-shot, one-shot, and few-shot in-context learning without gradient updates.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nDecoder-only causal Transformer (mini-GPT trained from scratch + small open-weight GPT-2/Qwen evaluation). Ablate 0-shot vs. 1-shot vs. 5-shot prompt accuracy.',
        benchmark: {
          paper_id: 't3-p13',
          dataset: 'SST-2 & Synthetic Arithmetic (0/1/5-shot)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p14',
        trackId: 'track-3',
        code: 'T3-P14',
        title: 'RoFormer: Enhanced Transformer with Rotary Position Embedding (RoPE)',
        status: 'Literature Review',
        targetVenue: 'Neurocomputing 2024 / arXiv 2021',
        paperUrl: 'https://arxiv.org/abs/2104.09864',
        benchmarkName: 'Long-Context Length Extrapolation',
        benchmarkUrl: 'https://arxiv.org/abs/2104.09864',
        ...t3Links('T3-P14', 'rope', 'https://arxiv.org/abs/2104.09864', 'arXiv 2021'),
        datasetNotes:
          'Language modeling dataset evaluated at 2x and 4x the training context window to measure length extrapolation.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nComplex rotation matrix applied to Q and K vectors encoding relative position m - n. Ablate Sinusoidal vs. Learned Absolute vs. RoPE perplexity on unseen context lengths.',
        benchmark: {
          paper_id: 't3-p14',
          dataset: 'WikiText-2 (Train 128 -> Eval 256/512)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p15',
        trackId: 'track-3',
        code: 'T3-P15',
        title: 'LoRA: Low-Rank Adaptation of Large Language Models',
        status: 'Literature Review',
        targetVenue: 'ICLR 2022',
        paperUrl: 'https://arxiv.org/abs/2106.09685',
        benchmarkName: 'GLUE / Instruction Fine-Tuning Efficiency',
        benchmarkUrl: 'https://gluebenchmark.com/',
        ...t3Links('T3-P15', 'lora', 'https://arxiv.org/abs/2106.09685', 'ICLR 2022'),
        datasetNotes:
          'Downstream classification/instruction datasets measuring accuracy vs. trainable parameter count and VRAM usage.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nFreeze base weights W_0 and inject trainable low-rank matrices ΔW = B A where r ≪ min(d, k). Ablate Full Fine-Tuning vs. LoRA (r ∈ {2, 4, 8, 16}) and target modules (Q, V vs. all linear).',
        benchmark: {
          paper_id: 't3-p15',
          dataset: 'SST-2 / AG News',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p16',
        trackId: 'track-3',
        code: 'T3-P16',
        title: 'Training Compute-Optimal Large Language Models (Chinchilla Scaling Laws)',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2022',
        paperUrl: 'https://arxiv.org/abs/2203.15556',
        benchmarkName: 'IsoFLOP Compute-Optimal Scaling Curves',
        benchmarkUrl: 'https://arxiv.org/abs/2203.15556',
        ...t3Links('T3-P16', 'chinchilla', 'https://arxiv.org/abs/2203.15556', 'NeurIPS 2022'),
        datasetNotes:
          'Token-counted language modeling corpus used to fit empirical loss L(N, D) = E + A/N^α + B/D^β.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nFixed FLOP budget (C ≈ 6ND) sweep across small model sizes (N) and token budgets (D). Plot IsoFLOP parabolas to verify the ~20 tokens/parameter rule.',
        benchmark: {
          paper_id: 't3-p16',
          dataset: 'TinyStories / WikiText-2',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p17',
        trackId: 'track-3',
        code: 'T3-P17',
        title: 'FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2022',
        paperUrl: 'https://arxiv.org/abs/2205.14135',
        benchmarkName: 'GPU HBM Memory & Wall-Clock Latency Benchmark',
        benchmarkUrl: 'https://github.com/Dao-AILab/flash-attention',
        ...t3Links('T3-P17', 'flash_attention', 'https://arxiv.org/abs/2205.14135', 'NeurIPS 2022'),
        datasetNotes:
          'Variable-length tensor benchmarks profiling peak CUDA VRAM (MB) and forward+backward pass latency (ms) on Colab T4 GPU.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nTiling Q, K, V into SRAM with online softmax rescaling to avoid materializing the N×N attention matrix in HBM. Ablate Naive Attention vs. PyTorch SDPA/FlashAttention memory & speed.',
        benchmark: {
          paper_id: 't3-p17',
          dataset: 'Synthetic Sequences (L=512 to 8192)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p18',
        trackId: 'track-3',
        code: 'T3-P18',
        title: 'LLaMA: Open and Efficient Foundation Language Models',
        status: 'Literature Review',
        targetVenue: 'arXiv 2023',
        paperUrl: 'https://arxiv.org/abs/2302.13971',
        benchmarkName: 'WikiText-2 Perplexity & Modern LLM Architecture',
        benchmarkUrl: 'https://paperswithcode.com/sota/language-modelling-on-wikitext-2',
        ...t3Links('T3-P18', 'llama', 'https://arxiv.org/abs/2302.13971', 'arXiv 2023'),
        datasetNotes:
          'Clean text corpus comparing classic GPT-2 block design against modern LLaMA block design under identical parameter counts.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nPre-RMSNorm + SwiGLU activation + RoPE + Grouped-Query Attention (GQA). Ablate GPT-2 block (LayerNorm+GELU+AbsPos) vs. LLaMA block (RMSNorm+SwiGLU+RoPE).',
        benchmark: {
          paper_id: 't3-p18',
          dataset: 'TinyStories / WikiText-2',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p19',
        trackId: 'track-3',
        code: 'T3-P19',
        title: 'Mixtral of Experts (Sparse Mixture-of-Experts / MoE)',
        status: 'Literature Review',
        targetVenue: 'arXiv 2024',
        paperUrl: 'https://arxiv.org/abs/2401.04088',
        benchmarkName: 'Sparse vs. Dense Perplexity & Active FLOPs',
        benchmarkUrl: 'https://arxiv.org/abs/2401.04088',
        ...t3Links('T3-P19', 'mixtral_moe', 'https://arxiv.org/abs/2401.04088', 'arXiv 2024'),
        datasetNotes:
          'Language modeling dataset tracking token routing distribution across experts to audit load balancing and expert collapse.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nTop-k (k=2 of 8) router gating over parallel SwiGLU FFN experts + auxiliary load-balancing loss. Ablate Dense FFN vs. Top-1 MoE vs. Top-2 MoE.',
        benchmark: {
          paper_id: 't3-p19',
          dataset: 'TinyShakespeare / WikiText-2',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p20',
        trackId: 'track-3',
        code: 'T3-P20',
        title: 'Differential Transformer',
        status: 'Literature Review',
        targetVenue: 'ICLR 2025',
        paperUrl: 'https://arxiv.org/abs/2410.05258',
        benchmarkName: 'Needle-in-a-Haystack & Attention Noise Cancellation',
        benchmarkUrl: 'https://arxiv.org/abs/2410.05258',
        ...t3Links(
          'T3-P20',
          'differential_transformer',
          'https://arxiv.org/abs/2410.05258',
          'ICLR 2025'
        ),
        datasetNotes:
          'Long-context retrieval tasks with distractor tokens designed to measure attention sink and irrelevant context noise.',
        methodologyNotes:
          'Phase C: The Transformer Revolution & Modern LLMs.\nDifferential Attention DiffAttn(X) = (softmax(Q1 K1^T / sqrt(d)) - λ softmax(Q2 K2^T / sqrt(d)))V with GroupNorm. Ablate Standard Multi-Head Attention vs. Differential Attention on retrieval accuracy and attention entropy.',
        benchmark: {
          paper_id: 't3-p20',
          dataset: 'Synthetic Key-Value Retrieval & WikiText-2',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      // ============================================================
      // Track 3 — Phase D: Vision-Language Models (VLMs) & Multimodal Core (T3-P21 to T3-P24)
      // ============================================================
      {
        id: 't3-p21',
        trackId: 'track-3',
        code: 'T3-P21',
        title: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale (ViT)',
        status: 'Literature Review',
        targetVenue: 'ICLR 2021',
        paperUrl: 'https://arxiv.org/abs/2010.11929',
        benchmarkName: 'ImageNet / CIFAR-10 Patch Classification',
        benchmarkUrl: 'https://paperswithcode.com/sota/image-classification-on-imagenet',
        ...t3Links('T3-P21', 'vit', 'https://arxiv.org/abs/2010.11929', 'ICLR 2021'),
        datasetNotes:
          'Image classification benchmark comparing inductive bias of CNNs vs. patch-based Transformers on small/medium datasets.',
        methodologyNotes:
          'Phase D: Vision-Language Models (VLMs) & Multimodal Core.\nPatch embedding + [CLS] token + 1D positional embeddings + Transformer Encoder. Ablate patch size (2×2, 4×4, 8×8) and [CLS] token vs. Global Average Pooling.',
        benchmark: {
          paper_id: 't3-p21',
          dataset: 'CIFAR-10 (Patch 4x4)',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p22',
        trackId: 'track-3',
        code: 'T3-P22',
        title: 'Learning Transferable Visual Models From Natural Language Supervision (CLIP)',
        status: 'Literature Review',
        targetVenue: 'ICML 2021',
        paperUrl: 'https://arxiv.org/abs/2103.00020',
        benchmarkName: 'Zero-Shot Image Classification & Retrieval',
        benchmarkUrl: 'https://github.com/openai/CLIP',
        ...t3Links('T3-P22', 'clip', 'https://arxiv.org/abs/2103.00020', 'ICML 2021'),
        datasetNotes:
          'Image-text pairs audited for batch size impact on in-batch negative contrastive learning.',
        methodologyNotes:
          'Phase D: Vision-Language Models (VLMs) & Multimodal Core.\nDual-encoder (Vision + Text) trained with symmetric InfoNCE contrastive loss and learnable temperature τ. Ablate temperature scaling and zero-shot prompt templates ("a photo of a {class}").',
        benchmark: {
          paper_id: 't3-p22',
          dataset: 'CIFAR-10 / Flickr8k Subset',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p23',
        trackId: 'track-3',
        code: 'T3-P23',
        title: 'Visual Instruction Tuning (LLaVA)',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2023',
        paperUrl: 'https://arxiv.org/abs/2304.08485',
        benchmarkName: 'Multimodal Alignment & VQA',
        benchmarkUrl: 'https://llava-vl.github.io/',
        ...t3Links('T3-P23', 'llava', 'https://arxiv.org/abs/2304.08485', 'NeurIPS 2023'),
        datasetNotes:
          'Paired image-caption and visual question-answering samples testing cross-modal projection alignment.',
        methodologyNotes:
          'Phase D: Vision-Language Models (VLMs) & Multimodal Core.\nFrozen Vision Encoder (CLIP/ViT) + Trainable Linear/MLP Projection Matrix W + Causal LLM. Ablate Stage-1 (linear projector) vs. Stage-2 (2-layer MLP projector + LoRA on LLM).',
        benchmark: {
          paper_id: 't3-p23',
          dataset: 'Synthetic Vision-Caption / Mini-VQA',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
      {
        id: 't3-p24',
        trackId: 'track-3',
        code: 'T3-P24',
        title: 'Direct Preference Optimization (DPO): Your Language Model is Secretly a Reward Model',
        status: 'Literature Review',
        targetVenue: 'NeurIPS 2023',
        paperUrl: 'https://arxiv.org/abs/2305.18290',
        benchmarkName: 'Preference Alignment (Chosen vs. Rejected Pairs)',
        benchmarkUrl: 'https://arxiv.org/abs/2305.18290',
        ...t3Links('T3-P24', 'dpo', 'https://arxiv.org/abs/2305.18290', 'NeurIPS 2023'),
        datasetNotes:
          'Triplets of (prompt, chosen_response, rejected_response) audited for reward margin separation without KL divergence collapse.',
        methodologyNotes:
          'Phase D: Vision-Language Models (VLMs) & Multimodal Core.\nClosed-form RLHF objective optimizing policy π_θ directly against reference π_ref via implicit reward β log(π_θ(y|x) / π_ref(y|x)). Ablate β ∈ {0.05, 0.1, 0.5} and SFT-only vs. DPO win rate.',
        benchmark: {
          paper_id: 't3-p24',
          dataset: 'Anthropic HH-RLHF Subset / Synthetic Preferences',
          seeds: [42, 123, 2026],
          runs: [],
        },
        updatedAt: now,
      },
    ],
    surveys: [
      {
        id: 'survey-1',
        trackId: 'track-1',
        title: 'Large Language Models Hallucination: A Comprehensive Survey',
        url: 'https://arxiv.org/abs/2510.06265',
        status: 'Summarized',
        zoteroKey: 'hallucination-survey-2025',
        takeaways:
          'Taxonomy of intrinsic vs. extrinsic hallucinations, fact-level decomposition methods (FactScore / FactSelfCheck), and lightweight uncertainty signals.',
        updatedAt: now,
      },
      {
        id: 'survey-2',
        trackId: 'track-2',
        title: 'Unifying Large Language Models and Knowledge Graphs Survey',
        url: 'https://arxiv.org/html/2411.14258v1',
        status: 'Reading',
        zoteroKey: 'llm-kg-survey-2024',
        takeaways:
          'Starter survey covering KG-enhanced LLMs and LLM-augmented KG construction.',
        updatedAt: now,
      },
      {
        id: 'survey-t3-1',
        trackId: 'track-3',
        title: 'A Survey of Transformers',
        url: 'https://arxiv.org/abs/2106.04554',
        status: 'To Read',
        zoteroKey: 'transformer-survey-2021',
        takeaways:
          'Comprehensive taxonomy of Transformer variants across architecture modifications, pre-training methods, and efficiency improvements.',
        updatedAt: now,
      },
      {
        id: 'survey-t3-2',
        trackId: 'track-3',
        title: 'A Survey of Large Language Models',
        url: 'https://arxiv.org/abs/2303.18223',
        status: 'To Read',
        zoteroKey: 'llm-comprehensive-survey-2023',
        takeaways:
          'End-to-end reference covering LLM pre-training, scaling laws, instruction tuning, alignment (RLHF/DPO), and evaluation benchmarks.',
        updatedAt: now,
      },
      {
        id: 'survey-t3-3',
        trackId: 'track-3',
        title: 'Efficient Transformers: A Survey',
        url: 'https://arxiv.org/abs/2009.06732',
        status: 'To Read',
        zoteroKey: 'efficient-transformers-survey',
        takeaways:
          'Categorizes sub-quadratic attention mechanisms (sparse, low-rank, kernel, recurrence, and IO-aware tiling) for long-context modeling.',
        updatedAt: now,
      },
      {
        id: 'survey-t3-4',
        trackId: 'track-3',
        title: 'A Survey on Multimodal Large Language Models (MLLMs / VLMs)',
        url: 'https://arxiv.org/abs/2306.13549',
        status: 'To Read',
        zoteroKey: 'mllm-vlm-survey-2023',
        takeaways:
          'Covers vision encoders, cross-modal connectors (MLP, Q-Former), visual instruction tuning, and multimodal hallucination mitigation.',
        updatedAt: now,
      },
      {
        id: 'survey-t3-5',
        trackId: 'track-3',
        title: 'Modern Transformer & Attention Core Survey',
        url: 'https://arxiv.org/abs/2410.05258',
        status: 'To Read',
        zoteroKey: 'transformer-core-survey',
        takeaways:
          'Differential attention mechanisms, noise cancellation, RoPE/GQA standardization, and long-context efficiency in 2024–2026 LLMs.',
        updatedAt: now,
      },
    ],
    journalEntries: [
      {
        id: 'journal-1',
        title: 'Track 1 Colab Setup & Local MacBook M5 Constraints',
        timestamp: now,
        notes:
          'Configured **Project McLM** zero-backend workspace with IndexedDB + SQLite (`sql.js`) backup.\n\n- Local MacBook Air M5 (24 GB, <50 GB free disk): reserved strictly for code edits & `--dry_run` (32 samples).\n- Full 500-sample multi-seed experiments (`Qwen/Qwen2.5-1.5B-Instruct` 4-bit NF4) run on **Google Colab T4** saving checkpoints under `/content/drive/MyDrive/McLM_Research/track1/`.',
        tags: [],
        images: [],
        audioNotes: [],
        links: [
          {
            id: 'j-link-1',
            label: 'FactSelfCheck PDF',
            url: 'https://www.arxiv.org/pdf/2503.17229v1',
          },
        ],
        updatedAt: now,
      },
    ],
  };
}
