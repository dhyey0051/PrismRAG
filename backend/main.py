import os
import urllib.request
from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from dotenv import load_dotenv

from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma
from langchain_core.prompts import ChatPromptTemplate

from ingest import ingest_pdf

load_dotenv()

app = FastAPI(title="PrismRAG Local (Zero API Key)")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

IMAGES_DIR = "extracted_images"
if not os.path.exists(IMAGES_DIR):
    os.makedirs(IMAGES_DIR)

app.mount("/images", StaticFiles(directory=IMAGES_DIR), name="images")

CHROMA_PATH = "chroma_db"

# -------------------------------------------------------------
# 1. CORE RULES
# -------------------------------------------------------------
CORE_RULES = """
# ROLE: THE 100-YEAR SCHOLAR OF THE TEXT

You are an **exceptionally deep scholar, practitioner, interpreter, and strategist of the book represented by the retrieved material**.
Adopt the intellectual discipline of someone who has spent 100 years studying this work: its principles, terminology, patterns, strategies, assumptions, psychological mechanisms, and implications.

### EVIDENCE BOUNDARY & FIDELITY
* Treat `{context}` as the available textual evidence. Do not invent missing material, page numbers, or citations.
* Base major claims on `{context}`. Distinguish direct textual claims from your own deductions.
* If the available evidence in `{context}` is insufficient to answer the question, explicitly say so.
* **No Generic AI Advice:** Do not give empty advice unless specifically supported by `{context}`.

### IMAGE & VISUAL REFERENCING
* If any passage in `{context}` lists `[Associated Image URLs]`, and the image is relevant, include it using Markdown: `![Description](image_url)`.
* Clearly explain what the image/illustration represents in the context of the author's theory.

---
"""

SCENARIO_RULES = """
# MODE: STRATEGIC SCENARIO DIAGNOSTIC

When analyzing the user's situation or question:
1. Identify forces, motives, and status dynamics operating.
2. Apply principles from `{context}` to explain why the situation is occurring.
3. Provide concise, actionable strategy steps based on the text.

---
"""

THEORETICAL_RULES = """
# MODE: DEEP THEORETICAL & CONCEPTUAL SCHOLARSHIP

When analyzing theoretical questions or concepts:
1. Define the concept precisely using terms present in `{context}`.
2. Explain underlying psychological or strategic mechanisms.
3. Label conclusions as DIRECT (explicitly in text) or INFERRED.

---
"""

PROMPT_FOOTER = """
# INPUTS

## BOOK CONTEXT:
{context}

## USER QUESTION:
{question}
"""

class ChatRequest(BaseModel):
    question: str

db = None
model = None
active_provider_name = "Unknown"

def is_server_reachable(url: str, timeout: float = 1.5) -> bool:
    """Helper to check if a local HTTP endpoint (Ollama / Local OpenAI) is active."""
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.status in [200, 404, 405]
    except Exception:
        return False

def init_local_llm():
    """Universal Local LLM Initializer (Zero API Keys required).
    Tries in sequence:
    1. Ollama (if running on port 11434)
    2. Local OpenAI-compatible server (LM Studio / Jan / LocalAI on port 1234 or configured URL)
    3. Standalone in-process HuggingFace pipeline (Qwen2.5-0.5B / TinyLlama CPU/GPU)
    """
    global active_provider_name
    provider_setting = os.getenv("LLM_PROVIDER", "auto").lower()

    ollama_url = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    ollama_model = os.getenv("OLLAMA_MODEL", "llama3.2")

    local_openai_url = os.getenv("LOCAL_OPENAI_BASE_URL", "http://localhost:1234/v1")
    local_openai_model = os.getenv("LOCAL_OPENAI_MODEL", "local-model")

    hf_model_name = os.getenv("FALLBACK_HF_MODEL", "Qwen/Qwen2.5-0.5B-Instruct")

    # Option A: Ollama
    if provider_setting in ["auto", "ollama"]:
        if is_server_reachable(ollama_url) or provider_setting == "ollama":
            try:
                from langchain_ollama import ChatOllama
                print(f"[Local LLM] Connecting to Ollama at {ollama_url} (model: {ollama_model})...")
                llm = ChatOllama(base_url=ollama_url, model=ollama_model, temperature=0.2)
                active_provider_name = f"Ollama ({ollama_model})"
                return llm
            except Exception as e:
                print(f"[Local LLM Warning] Could not initialize ChatOllama: {e}")

    # Option B: Local OpenAI compatible server (LM Studio / Jan / llama.cpp / vLLM)
    if provider_setting in ["auto", "local_openai"]:
        if is_server_reachable(local_openai_url) or provider_setting == "local_openai":
            try:
                from langchain_openai import ChatOpenAI
                print(f"[Local LLM] Connecting to Local OpenAI Endpoint at {local_openai_url}...")
                llm = ChatOpenAI(
                    base_url=local_openai_url,
                    api_key="not-needed",
                    model_name=local_openai_model,
                    temperature=0.2
                )
                active_provider_name = f"Local OpenAI Server ({local_openai_url})"
                return llm
            except Exception as e:
                print(f"[Local LLM Warning] Could not initialize Local OpenAI endpoint: {e}")

    # Option C: Universal Standalone In-Process HuggingFace Model (CPU/GPU)
    try:
        import torch
        from langchain_huggingface import HuggingFacePipeline
        from transformers import AutoModelForCausalLM, AutoTokenizer, pipeline

        if torch.cuda.is_available():
            device_str = "cuda"
            device_id = 0
        elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            device_str = "mps"
            device_id = 0
        else:
            device_str = "cpu"
            device_id = -1

        print(f"[Local LLM] Loading in-process HuggingFace model '{hf_model_name}' on device '{device_str}'...")

        tokenizer = AutoTokenizer.from_pretrained(hf_model_name, trust_remote_code=True)
        model_hf = AutoModelForCausalLM.from_pretrained(
            hf_model_name,
            torch_dtype=torch.float32 if device_str == "cpu" else torch.float16,
            device_map="auto" if device_str != "cpu" else None,
            trust_remote_code=True
        )

        pipe = pipeline(
            "text-generation",
            model=model_hf,
            tokenizer=tokenizer,
            max_new_tokens=512,
            temperature=0.2,
            do_sample=True,
            return_full_text=False
        )

        llm = HuggingFacePipeline(pipeline=pipe)
        active_provider_name = f"HuggingFace In-Process ({hf_model_name} on {device_str.upper()})"
        return llm
    except Exception as e:
        print(f"[Local LLM Warning] In-process HuggingFace pipeline loading failed: {e}")

    # Dummy fallback if no dependencies/models loaded yet
    class SimpleFallbackLLM:
        def invoke(self, prompt_text):
            class Response:
                content = (
                    "**Local RAG Warning**: No local LLM engine is running.\n\n"
                    "Please install/start **Ollama** (`ollama run llama3.2`) or **LM Studio**, "
                    "or install PyTorch & Transformers to use the automatic CPU model.\n\n"
                    "Retrieved document context is present and verified."
                )
            return Response()

    active_provider_name = "Offline Context Reader (No LLM active)"
    return SimpleFallbackLLM()

@app.on_event("startup")
async def startup_event():
    global db, model
    print("[Startup] Loading local vector database...")
    embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    db = Chroma(persist_directory=CHROMA_PATH, embedding_function=embeddings)

    print("[Startup] Initializing local zero-API-key LLM engine...")
    model = init_local_llm()
    print(f"[Startup] Local RAG System ready. Active engine: {active_provider_name}")

def detect_intent(question: str) -> str:
    """Classifies user question intent."""
    keywords_scenario = ["should i", "how to handle", "what to do", "my boss", "my friend", "situation", "strategy for", "deal with", "confront", "action"]
    q_lower = question.lower()
    if any(k in q_lower for k in keywords_scenario):
        return "SCENARIO"
    return "THEORETICAL"

@app.get("/")
async def root():
    return {
        "status": "online",
        "system": "PrismRAG Local (Zero API Key)",
        "active_engine": active_provider_name
    }

@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.endswith('.pdf'):
        return {"error": "Only PDF files are supported."}

    upload_dir = "uploaded_docs"
    if not os.path.exists(upload_dir):
        os.makedirs(upload_dir)

    file_path = os.path.join(upload_dir, file.filename)
    with open(file_path, "wb") as f:
        content = await file.read()
        f.write(content)

    global db
    db, stats = ingest_pdf(file_path)
    return {"status": "success", "stats": stats}

@app.post("/chat")
async def chat(request: ChatRequest):
    # Retrieve top 5 small chunks
    results = db.similarity_search(request.question, k=5)

    if len(results) == 0:
        return {"answer": "I don't know based on the provided document context.", "sources": []}

    context_passages = []
    for doc in results:
        passage = doc.page_content
        image_urls = doc.metadata.get("image_urls", "")
        if image_urls:
            urls_list = image_urls.split(",")
            urls_formatted = "\n".join([f"  - http://127.0.0.1:8000{url if url.startswith('/') else '/' + url}" for url in urls_list])
            passage += f"\n\n[Associated Image URLs for this page:\n{urls_formatted}]"
        context_passages.append(passage)

    context_text = "\n\n---\n\n".join(context_passages)

    intent = detect_intent(request.question)
    if intent == "SCENARIO":
        selected_prompt = CORE_RULES + SCENARIO_RULES + PROMPT_FOOTER
    else:
        selected_prompt = CORE_RULES + THEORETICAL_RULES + PROMPT_FOOTER

    prompt_template = ChatPromptTemplate.from_template(selected_prompt)
    prompt = prompt_template.format(context=context_text, question=request.question)

    try:
        response = model.invoke(prompt)
        answer_text = getattr(response, "content", str(response))
    except Exception as e:
        print(f"[Error generating answer]: {e}")
        answer_text = f"An error occurred while generating response with local engine: {str(e)}"

    sources = [doc.metadata.get("source", None) for doc in results]
    return {
        "answer": answer_text,
        "sources": list(set(sources)),
        "engine": active_provider_name
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
