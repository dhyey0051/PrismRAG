# 🌈 PrismRAG Local (Zero API Key Edition)

**PrismRAG Local** is a universal, 100% offline **Retrieval-Augmented Generation (RAG)** system designed to run on **any PC** (Windows, macOS, Linux; CPU or GPU) without requiring **any API key or external cloud service**.

---

## ⚡ Key Highlights (No API Keys Required!)

- 🔒 **100% Private & Offline**: No cloud API keys (`GROQ_API_KEY`, `OPENAI_API_KEY`) needed. All document data and AI reasoning stay strictly on your local machine.
- 💻 **Universal Hardware Support**: Automatically selects compute hardware (`CUDA` GPU $\rightarrow$ Apple Silicon `MPS` $\rightarrow$ Standard `CPU`).
- 🤖 **Universal Local LLM Router**:
  1. **Ollama Integration**: Auto-connects to Ollama (`http://localhost:11434`) if running (`llama3.2`, `qwen2.5`, `mistral`, etc.).
  2. **Local OpenAI Endpoint**: Connects to LM Studio, Jan.ai, or LocalAI (`http://localhost:1234/v1`) if running.
  3. **Zero-Setup In-Process Fallback**: Includes a standalone, fast in-process HuggingFace model (`Qwen2.5-0.5B-Instruct` or `TinyLlama`) that runs directly inside Python on any standard PC CPU without extra software!
- 📚 **Local Vector Database & Embeddings**: Uses `all-MiniLM-L6-v2` (`sentence-transformers`) and `ChromaDB` stored locally on disk.
- 🖼️ **PDF Text & Image Extraction**: Extracts embedded PDF figures and renders them inside Markdown chat windows.
- 🎨 **Futuristic Multi-Theme UI**: Cyber-Glass tech & Spider-Verse emblem themes with Web Speech API text-to-speech reading.

---

## 🚀 Quick Start Guide

### Option 1: 1-Click Launchers (Recommended)

#### **Windows Users**
Simply double-click:
- **`run_all.bat`**: Launches both Backend (`127.0.0.1:8000`) and Frontend (`localhost:5173`) automatically!

*(Or run `run_backend.bat` and `run_frontend.bat` individually)*.

#### **macOS / Linux Users**
Open a terminal in `rag_no_api_key/` and run:
```bash
chmod +x run_all.sh
./run_all.sh
```

---

### Option 2: Manual Terminal Setup

#### 1. Backend Setup (FastAPI & ChromaDB)
```bash
cd backend

# Create virtual environment
python -m venv .venv

# Activate environment (Windows)
.\.venv\Scripts\activate.ps1
# Activate environment (macOS/Linux)
source .venv/bin/activate

# Install requirements
pip install -r requirements.txt

# Start backend server
python main.py
```
*Backend will run at: `http://127.0.0.1:8000`*

#### 2. Frontend Setup (React + Vite)
```bash
cd frontend

# Install node packages
npm install

# Start development web server
npm run dev
```
*Frontend will run at: `http://localhost:5173`*

---

## 🧠 Optional Local Engines for Higher Accuracy

While PrismRAG Local will run out of the box using Python CPU mode, you can easily use larger models by starting Ollama or LM Studio:

### Using Ollama (Recommended for high performance)
1. Download Ollama from [ollama.com](https://ollama.com/).
2. Run your preferred model:
   ```bash
   ollama run llama3.2
   # or
   ollama run qwen2.5
   ```
3. PrismRAG will **automatically detect Ollama** and use it for responses!

### Using LM Studio / LocalAI
1. Start LM Studio and load any GGUF model.
2. Enable the **Local Server** (Port 1234).
3. PrismRAG will automatically connect and process requests!

---

## ⚙️ Configuration (`backend/.env`)

You can customize the model loading logic in `backend/.env`:
```env
LLM_PROVIDER=auto
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2
LOCAL_OPENAI_BASE_URL=http://localhost:1234/v1
FALLBACK_HF_MODEL=Qwen/Qwen2.5-0.5B-Instruct
```

---

<p center>Crafted for Privacy, Performance & Universal Local AI Intelligence</p>
