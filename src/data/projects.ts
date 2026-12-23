// ─────────────────────────────────────────────
// PROJECTS DATA — edit this file to update the projects section
//
// Ordering is deliberate: this portfolio targets AI/ML engineering first and
// data science / analyst roles second, so the ML work leads, the analytics
// work backs it up, and app engineering sits underneath as supporting
// evidence. The first three entries are also what the homepage featured strip
// renders (Hero.tsx slices projects[0..2]).
// ─────────────────────────────────────────────

export interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  sourceUrl: string;
  demoUrl: string;
  /** What the demo button says, if "Live demo" would promise too much. */
  demoLabel?: string;
  status: string;
  imgSrc?: string;
  imgAlt?: string;
  pathLabel?: string;
  layout: "featured" | "card" | "compact" | "wide" | "terminal";
  /** The one figure to remember, and what it means. */
  result?: { figure: string; means: string };
}

export const projects: Project[] = [
  {
    id: "pokemon-tcg-move-prediction",
    title: "POKEMON_TCG_MOVE_PREDICTION",
    description: `A behaviour-cloning model that predicts which legal move a winning agent chooses in recorded Pokémon TCG AI battles, trained on 3.35M rows from 4,604 recorded games, with 83 features. Each decision is a variable-length menu of options, so it is framed as learning-to-rank — LightGBM's LGBMRanker with a LambdaRank objective — rather than classification. Splits are made by episode (70/15/15 for train, validation and test), never by row, so turns from the same game never sit on both sides of the split. The final model reaches 57.4% top-1 accuracy on 50,649 held-out decisions against a 21.7% random baseline (2.65x), and the true move is in its top 3 88% of the time. A 7-run experiment log on a fixed test set isolated what mattered: the largest single gain (+0.054) came from reverse-engineering undocumented option indices to recover which card each move refers to, while a matched-volume control showed that filtering for "stronger" episodes did not help at all.`,
    tags: [
      "PYTHON",
      "LIGHTGBM",
      "LAMBDARANK",
      "FEATURE_ENGINEERING",
      "ABLATION_STUDY",
      "MODEL_EVALUATION",
      "LEARNING_TO_RANK",
    ],
    sourceUrl: "https://github.com/Tanush1206/pokemon-tcg-move-prediction",
    demoUrl: "#",
    status: "ML_Model",
    pathLabel: "SRC: /ml/pokemon-tcg-move-prediction",
    result: { figure: "57.4%", means: "of moves predicted exactly, against 21.7% for random guessing" },
    layout: "terminal", // New lead ML project: strongest quantified result, full-width row at top
  },
  {
    id: "rag-based-ai",
    title: "RAG_BASED_AI",
    description: `A fully offline Retrieval-Augmented QA pipeline that turns Hindi-language course videos into a searchable English knowledge base — no external APIs, every model runs locally. The flow chains ffmpeg audio extraction, Whisper large-v2 transcription with translation into timestamped segments, and embedding of each segment with a local bge-m3 model. A question is embedded the same way, the top 5 segments are retrieved by cosine similarity, and only those reach a local deepseek-r1 LLM through Ollama. The prompt instructs the model to answer only from the retrieved segments, cite the video number, title and timestamp, and say so when the answer isn't there — which is designed to reduce hallucination and to keep answers traceable to the source. Embedding a long course initially crashed the Ollama runner mid-request; the cause was oversized single requests, fixed by sending segments in fixed-size batches.`,
    tags: [
      "PYTHON",
      "RAG",
      "EMBEDDINGS",
      "VECTOR_SEARCH",
      "WHISPER",
      "LOCAL_LLM",
    ],
    sourceUrl: "https://github.com/Tanush1206/rag_based_ai",
    demoUrl: "#",
    status: "ML_Pipeline",
    pathLabel: "SRC: /ml/rag-based-ai",
    result: { figure: "0", means: "external API calls: every model runs locally, and answers cite their video and timestamp" },
    layout: "terminal", // Lead ML project: full-width row at the top of the grid
  },
  {
    id: "llm-utility-lab",
    title: "LLM_UTILITY_LAB",
    description: `A modular LLM utility application for text summarization and context-aware question answering, built in Python with the Groq API through its OpenAI-compatible interface. The system separates LLM client communication, prompt construction, summarization, Q&A, response modelling and evaluation into independent modules, while tracking input, output and total token usage for every request. Context-aware Q&A is explicitly grounded in user-provided context to reduce unsupported answers. A dedicated evaluation runner scores live responses against a small suite of three predefined cases, saves each run with its model, temperature and prompt version, and flags any case that regresses from pass to fail between runs. It is served as a FastAPI service in Docker, deployed on Render, with 58 pytest tests running in GitHub Actions CI.`,
    tags: [
      "PYTHON",
      "LLM_APPLICATION",
      "GROQ_API",
      "PROMPT_ENGINEERING",
      "CONTEXT_AWARE_QA",
      "TEXT_SUMMARIZATION",
      "LLM_EVALUATION",
      "TOKEN_TRACKING",
      "PYTEST",
      "FASTAPI",
    ],
    sourceUrl: "https://github.com/Tanush1206/llm-utility-lab",
    demoUrl: "https://llm-utility-lab.onrender.com/docs",
    status: "LLM_Application",
    pathLabel: "SRC: /llm/llm-utility-lab",
    result: { figure: "58", means: "automated tests, plus an evaluation run that flags cases that stop passing" },
    layout: "terminal",
  },
  {
    id: "customer-churn-prediction",
    title: "CUSTOMER_CHURN_PREDICTION",
    description: `An end-to-end telecom customer churn prediction system built with scikit-learn and deployed as an interactive Streamlit application. The pipeline handles numerical scaling and categorical encoding through a leakage-safe ColumnTransformer and compares Logistic Regression, Random Forest and Gradient Boosting on held-out data. Logistic Regression was kept — within 0.003 ROC-AUC of Gradient Boosting and directly interpretable — and its regularisation was tuned with 5-fold cross-validation on the training set. Instead of the default 0.50 decision threshold, a 0.30 threshold was chosen by maximising F1 on out-of-fold training predictions. On the held-out test set that lifts churn recall from 55.9% to 75.1% at 51.8% precision, with 84.1% ROC-AUC. The deployed interface also exposes feature-level model contributions to explain why a customer was flagged as high or low risk.`,
    tags: [
      "PYTHON",
      "SCIKIT_LEARN",
      "LOGISTIC_REGRESSION",
      "FEATURE_ENGINEERING",
      "CROSS_VALIDATION",
      "THRESHOLD_OPTIMIZATION",
      "MODEL_EXPLAINABILITY",
      "STREAMLIT",
    ],
    sourceUrl: "https://github.com/Tanush1206/Customer-Churn-Prediction",
    demoUrl:
      "https://customer-churn-prediction-q8sfu8ah5e2ylzz6smxjzh.streamlit.app/",
    status: "Deployed_ML_App",
    pathLabel: "SRC: /ml/customer-churn-prediction",
    result: { figure: "75.1%", means: "of leaving customers caught, up from 55.9%, at 51.8% precision" },
    layout: "terminal",
  },
  {
    id: "superstore-analysis",
    title: "SUPERSTORE_PROFITABILITY_ANALYSIS",
    description: `A PostgreSQL and Power BI investigation, on the public Sample Superstore dataset, into whether a retailer's margin problem came from product mix or from pricing. Across 9,994 line items (5,009 orders, $2.3M revenue, 793 customers, 2014–2017), margin holds at 29.5% undiscounted but turns negative past a 25% discount and reaches −77% beyond 40% — converting a vague concern into a specific policy threshold. Central region discounts 24.0% on average for a 7.9% margin against West's 10.9% for 14.9%, and the pattern holds at sub-category, region, category and customer level. Delivered as an interactive Power BI dashboard with DAX measures and cross-filtering, backed by PostgreSQL queries (CASE bucketing, window functions, cohort retention, RFM segmentation), alongside a recommendation worth an estimated $35K over the four years of data, assuming order volume holds, with a single-region test proposed to measure that before rollout. Data preparation caught a Windows-1252 encoding failure and a silent US-date parsing trap, and the load was reconciled against independently computed control totals.`,
    tags: [
      "POSTGRESQL",
      "SQL",
      "POWER_BI",
      "DAX",
      "POWER_QUERY",
      "DATA_VALIDATION",
      "BUSINESS_RECOMMENDATION",
    ],
    sourceUrl: "https://github.com/Tanush1206/superstore-powerbi-analysis",
    demoUrl: "#",
    status: "Analytics_Case_Study",
    pathLabel: "SRC: /data/superstore-analysis",
    result: { figure: "−77%", means: "margin once discounts pass 40%, against 29.5% with no discount" },
    layout: "terminal", // Lead analytics project: full-width row
  },
  {
    id: "kaption",
    title: "KAPTION",
    description: `A private, offline captioning app, released as v1.6.0 and installed with a single command. faster-whisper transcription and M2M100 translation run on the user's own GPU or CPU, so the video never leaves the machine, across 9 languages including Hinglish. A Celery worker keeps long inference off the API, and the app picks the speech model to fit the hardware (large-v3 on GPU, turbo or small on CPU). Transcripts are embedded into ChromaDB for semantic search, with a caption editor and burned-in MP4 or SRT/VTT export on top. The installer checks every download against SHA-256 checksums, interrupted jobs are requeued automatically, and a request guard blocks DNS-rebinding and cross-origin calls. Speech accuracy was measured on Google's FLEURS set (3–7% word error on European languages, 26% on Hindi), which exposed a silence-detection bug on quiet recordings (English 59% → 6% once fixed) and led to dropping four languages that scored poorly. 490+ backend tests.`,
    tags: [
      "LOCAL_FIRST_AI",
      "WHISPER",
      "PYTHON",
      "FASTAPI",
      "CELERY",
      "NEXT.JS",
      "DOCKER",
    ],
    sourceUrl: "https://github.com/Tanush1206/Kaption",
    demoUrl: "https://tanush1206.github.io/Kaption/",
    demoLabel: "Visit website",
    status: "Released_v1.6.0",
    pathLabel: "SRC: /ml/kaption",
    result: { figure: "6%", means: "word error rate on English speech, down from 59% before a fix" },
    layout: "featured",
  },
  {
    id: "atw",
    title: "ATW_MOBILE",
    description: `The complete Flutter frontend of a driver and medic coordination app for a logistics client in Cairo, built during my internship at CYPARTA. I built every screen from start to finish, covering the trip lifecycle (request, acceptance, live status, completion), real-time GPS telemetry views and post-trip EMS reporting.`,
    tags: ["FLUTTER", "FIREBASE", "REAL_TIME_DATA", "MOBILE_UI"],
    sourceUrl: "#", // The client's repository answers 404 to visitors.
    demoUrl: "#",
    status: "Internship_Work",
    pathLabel: "SRC: /mobile/atw-mobile",
    layout: "compact",
  },
];
