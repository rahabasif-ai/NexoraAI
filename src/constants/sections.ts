import type { SectionId } from '../types.ts';

export interface SectionQuickAction {
  id: string;
  label: string;
  promptPrefix: string;
}

export interface AssistantSectionMeta {
  id: SectionId;
  name: string;
  shortName: string;
  subtitle: string;
  description: string;
  placeholder: string;
  capabilities: string[];
  starterPrompts: Array<{ label: string; prompt: string }>;
  quickActions: SectionQuickAction[];
}

export const ASSISTANT_SECTIONS: AssistantSectionMeta[] = [
  {
    id: 'ask',
    name: 'Ask Anything',
    shortName: 'Ask Anything',
    subtitle: 'General Intelligence',
    description:
      'Ask any question directly in English, Urdu, Roman Urdu, or any language—brainstorm, analyze, summarize, and solve everyday challenges.',
    placeholder: 'Ask NEXORA anything in English, Urdu, Roman Urdu, or any language…',
    capabilities: [
      'Deep general knowledge & reasoning',
      'Multilingual conversation & writing',
      'Brainstorming, planning & structured summaries',
      'Context-aware follow-up dialogue',
    ],
    starterPrompts: [
      {
        label: 'Explain a complex topic simply',
        prompt: 'Explain how quantum computing differs from classical computing using a clear everyday analogy.',
      },
      {
        label: 'Urdu / Roman Urdu inquiry',
        prompt: 'Muje time management behtar karne ke 5 practical tareeqe Roman Urdu mein samjhayein.',
      },
      {
        label: 'Strategic writing',
        prompt: 'Help me draft a concise, persuasive project proposal email for launching a clean-energy campus initiative.',
      },
      {
        label: 'Decision framework',
        prompt: 'Compare the trade-offs between learning TypeScript vs Python first for someone aiming to build web products.',
      },
    ],
    quickActions: [
      { id: 'summarize', label: 'Summarize', promptPrefix: 'Summarize the following clearly with key takeaways:\n\n' },
      { id: 'brainstorm', label: 'Brainstorm Ideas', promptPrefix: 'Generate 7 creative, practical ideas for: ' },
      { id: 'stepbystep', label: 'Step-by-Step', promptPrefix: 'Explain step by step in simple terms: ' },
    ],
  },
  {
    id: 'study',
    name: 'Study Assistant',
    shortName: 'Study',
    subtitle: 'Academic & Exam Tutor',
    description:
      'Master academic subjects with step-by-step math solutions, concept breakdowns, revision notes, and interactive practice MCQs.',
    placeholder: 'Ask a study question, paste a math problem, or request practice MCQs…',
    capabilities: [
      'Step-by-step math & physics problem solving',
      'Concept explanations with clear examples',
      'Custom MCQs & practice quizzes with answers',
      'Structured short notes & revision sheets',
    ],
    starterPrompts: [
      {
        label: 'Solve math step by step',
        prompt: 'Solve step by step and explain each rule: Find the derivative of f(x) = (3x^2 + 2x) * e^x.',
      },
      {
        label: 'Generate practice MCQs',
        prompt: 'Create 5 university-level MCQs on Cellular Respiration with answers and brief explanations at the end.',
      },
      {
        label: 'Create revision notes',
        prompt: 'Create concise, structured revision notes on Newton’s Laws of Motion with real-world examples.',
      },
      {
        label: 'Explain in Urdu',
        prompt: 'Photosynthesis ka amal Urdu mein asaan alfaaz aur misaal ke sath samjhayein.',
      },
    ],
    quickActions: [
      { id: 'math', label: 'Solve Step-by-Step', promptPrefix: 'Solve this problem step by step, explaining every transition clearly:\n\n' },
      { id: 'mcq', label: 'Generate 5 MCQs', promptPrefix: 'Generate 5 multiple-choice practice questions (with answer key & explanations) on: ' },
      { id: 'notes', label: 'Revision Notes', promptPrefix: 'Create concise, exam-ready revision notes with key definitions and examples for: ' },
    ],
  },
  {
    id: 'language',
    name: 'Language Assistant',
    shortName: 'Language',
    subtitle: 'Multilingual & Writing Mastery',
    description:
      'Translate naturally across English, Urdu, Roman Urdu, and global languages; polish grammar, tone, vocabulary, and idioms.',
    placeholder: 'Paste text to translate, fix grammar, rewrite, or ask about Urdu/English expressions…',
    capabilities: [
      'Natural English ↔ Urdu ↔ Roman Urdu translation',
      'Grammar correction with clear explanations',
      'Tone-aware rewriting & vocabulary coaching',
      'Idioms, cultural nuance & mixed-language fluency',
    ],
    starterPrompts: [
      {
        label: 'Translate to Urdu script',
        prompt: 'Translate into natural, eloquent Urdu script (اردو) and provide Roman Urdu pronunciation: "Innovation begins when curiosity meets discipline."',
      },
      {
        label: 'Polish & correct grammar',
        prompt: 'Correct the grammar and improve clarity while keeping my voice natural: "Yesterday I was went to the office for discuss regarding the new project timeline."',
      },
      {
        label: 'Roman Urdu to formal English',
        prompt: 'Convert this Roman Urdu message into polite professional English: "Assalam o Alaikum, kya aap mujhe kal ki meeting ka agenda bhej sakte hain?"',
      },
      {
        label: 'Vocabulary & nuance',
        prompt: 'Explain the difference between "empathy", "sympathy", and "compassion" with example sentences.',
      },
    ],
    quickActions: [
      { id: 'to-urdu', label: 'Translate → Urdu', promptPrefix: 'Translate the following into natural Urdu (اردو) and include Roman Urdu if helpful:\n\n' },
      { id: 'to-english', label: 'Translate → English', promptPrefix: 'Translate the following into natural, fluent English:\n\n' },
      { id: 'grammar', label: 'Fix Grammar', promptPrefix: 'Correct any grammar or phrasing errors and explain what was improved:\n\n' },
      { id: 'rewrite', label: 'Refine Tone', promptPrefix: 'Rewrite the following to sound clear, polished, and professional:\n\n' },
    ],
  },
  {
    id: 'coding',
    name: 'Coding Assistant',
    shortName: 'Coding',
    subtitle: 'Software Engineering & Debugging',
    description:
      'Write clean code, debug errors, understand algorithms line by line, and refactor across Python, C++, TypeScript, JavaScript, HTML, CSS, and SQL.',
    placeholder: 'Paste code to debug, request an implementation, or ask for a line-by-line walkthrough…',
    capabilities: [
      'Production-ready code generation',
      'Root-cause debugging & error explanation',
      'Line-by-line code walkthroughs',
      'Architecture, refactoring & performance tips',
    ],
    starterPrompts: [
      {
        label: 'Debug TypeScript / React',
        prompt: 'Why does calling setState inside a loop in React sometimes miss updates, and how do functional updaters fix it? Show a clean TypeScript example.',
      },
      {
        label: 'Python algorithm walkthrough',
        prompt: 'Write a clean Python binary search function with type hints, edge-case handling, and a line-by-line explanation.',
      },
      {
        label: 'C++ memory & pointers',
        prompt: 'Explain the difference between std::unique_ptr and std::shared_ptr in C++ with practical code examples.',
      },
      {
        label: 'SQL optimization',
        prompt: 'Explain how database indexes speed up SELECT queries and when composite indexes should be ordered carefully.',
      },
    ],
    quickActions: [
      { id: 'debug', label: 'Debug Error', promptPrefix: 'Identify the root cause of this bug and provide the fixed code:\n\n' },
      { id: 'explain', label: 'Explain Line-by-Line', promptPrefix: 'Explain this code line by line in clear terms:\n\n' },
      { id: 'refactor', label: 'Refactor & Improve', promptPrefix: 'Refactor this code for readability, safety, and performance:\n\n' },
    ],
  },
  {
    id: 'document',
    name: 'Document Assistant',
    shortName: 'Documents',
    subtitle: 'PDF & Knowledge Retrieval (RAG)',
    description:
      'Upload PDFs, lecture notes, reports, or text files. NEXORA indexes passages for grounded Q&A, summaries, definitions, and cited answers.',
    placeholder: 'Upload a PDF or document above, then ask questions, request summaries, or extract key points…',
    capabilities: [
      'PDF, TXT, Markdown, CSV & JSON ingestion',
      'Retrieval-augmented passage grounding',
      'Clear separation of document facts vs general knowledge',
      'Executive summaries, notes & glossary extraction',
    ],
    starterPrompts: [
      {
        label: 'Summarize uploaded document',
        prompt: 'Provide a structured executive summary of the uploaded document, highlighting its core thesis and major sections.',
      },
      {
        label: 'Extract key definitions',
        prompt: 'Extract all important terms, definitions, and core concepts mentioned in the uploaded document.',
      },
      {
        label: 'Find key action points',
        prompt: 'List the most critical findings, conclusions, or action items from the uploaded document with page citations.',
      },
      {
        label: 'Explain a difficult section',
        prompt: 'Explain the most technical or complex concepts in the uploaded document in simple student-friendly language.',
      },
    ],
    quickActions: [
      { id: 'doc-summary', label: 'Summarize Doc', promptPrefix: 'Summarize the uploaded document(s) clearly with citations: ' },
      { id: 'doc-points', label: 'Key Points', promptPrefix: 'Extract the most important bullet points and evidence from the uploaded document(s): ' },
      { id: 'doc-defs', label: 'Extract Definitions', promptPrefix: 'Extract key concepts and definitions from the uploaded document(s): ' },
    ],
  },
  {
    id: 'image',
    name: 'Image Intelligence',
    shortName: 'Images',
    subtitle: 'Multimodal Visual Understanding',
    description:
      'Upload charts, diagrams, handwritten notes, textbook figures, or photos to analyze visual details, read text, and answer questions.',
    placeholder: 'Attach an image and ask NEXORA to analyze diagrams, extract text, or explain what it shows…',
    capabilities: [
      'Diagram, chart & graph interpretation',
      'OCR & visible text extraction',
      'Educational figure & math problem reading',
      'Detailed visual scene & object analysis',
    ],
    starterPrompts: [
      {
        label: 'Explain a diagram or chart',
        prompt: 'Analyze the attached diagram or chart: explain what each axis, label, or component represents and summarize the main insight.',
      },
      {
        label: 'Extract & structure text',
        prompt: 'Read all visible text in the attached image accurately and organize it into clean, structured markdown.',
      },
      {
        label: 'Solve problem from photo',
        prompt: 'Read the question or equation in this image and walk me through the complete solution step by step.',
      },
      {
        label: 'Describe visual details',
        prompt: 'Provide a thorough, structured description of all objects, layout, colors, and context visible in this image.',
      },
    ],
    quickActions: [
      { id: 'ocr', label: 'Extract Text', promptPrefix: 'Extract and transcribe all visible text from the attached image accurately.' },
      { id: 'diagram', label: 'Explain Diagram', promptPrefix: 'Explain the diagram, chart, or visual structure in this image clearly.' },
      { id: 'describe', label: 'Detailed Analysis', promptPrefix: 'Analyze this image thoroughly and answer: ' },
    ],
  },
];

export const SECTION_MAP: Record<SectionId, AssistantSectionMeta> = {
  ask: ASSISTANT_SECTIONS[0],
  study: ASSISTANT_SECTIONS[1],
  language: ASSISTANT_SECTIONS[2],
  coding: ASSISTANT_SECTIONS[3],
  document: ASSISTANT_SECTIONS[4],
  image: ASSISTANT_SECTIONS[5],
};

export const LANGUAGE_OPTIONS = [
  { value: 'auto', label: 'Auto-Detect' },
  { value: 'English', label: 'English' },
  { value: 'Urdu (اردو)', label: 'Urdu (اردو)' },
  { value: 'Roman Urdu', label: 'Roman Urdu' },
  { value: 'Arabic (العربية)', label: 'Arabic (العربية)' },
  { value: 'Spanish (Español)', label: 'Spanish (Español)' },
  { value: 'French (Français)', label: 'French (Français)' },
  { value: 'German (Deutsch)', label: 'German (Deutsch)' },
  { value: 'Chinese (中文)', label: 'Chinese (中文)' },
];
