import os
import glob
import fitz  # PyMuPDF
from langchain_community.document_loaders import PyMuPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_community.vectorstores import Chroma

# Configuration
CHROMA_PATH = "chroma_db"
IMAGES_DIR = "extracted_images"
DATA_PATH = "."

def extract_images_from_pdf(pdf_path):
    """Extracts all embedded images from a PDF file and returns a mapping of page -> image_urls."""
    if not os.path.exists(IMAGES_DIR):
        os.makedirs(IMAGES_DIR)

    doc = fitz.open(pdf_path)
    page_image_map = {}

    print(f"Extracting images from {pdf_path}...")
    total_images = 0
    pdf_prefix = os.path.splitext(os.path.basename(pdf_path))[0].replace(" ", "_")

    for page_num in range(len(doc)):
        page = doc[page_num]
        image_list = page.get_images(full=True)
        page_images = []

        for img_index, img_info in enumerate(image_list):
            xref = img_info[0]
            base_image = doc.extract_image(xref)
            image_bytes = base_image["image"]
            image_ext = base_image["ext"]

            # Ignore tiny icon images (e.g., smaller than 3KB)
            if len(image_bytes) < 3072:
                continue

            image_filename = f"{pdf_prefix}_page_{page_num + 1}_img_{img_index + 1}.{image_ext}"
            image_path = os.path.join(IMAGES_DIR, image_filename)

            with open(image_path, "wb") as f:
                f.write(image_bytes)

            image_url = f"/images/{image_filename}"
            page_images.append(image_url)
            total_images += 1

        if page_images:
            page_image_map[page_num + 1] = page_images

    print(f"Extracted {total_images} relevant images across pages.")
    return page_image_map, total_images

def ingest_pdf(pdf_path):
    """Ingests a single PDF file into ChromaDB with image extraction and page tags."""
    filename = os.path.basename(pdf_path)
    print(f"Ingesting PDF: {filename}...")

    page_image_map, total_images = extract_images_from_pdf(pdf_path)
    loader = PyMuPDFLoader(pdf_path)
    pdf_docs = loader.load()

    for doc in pdf_docs:
        page_num = doc.metadata.get("page", 0) + 1
        image_info = ""
        if page_num in page_image_map:
            urls = page_image_map[page_num]
            image_info = f"\n[Associated Image URLs for Page {page_num}:\n" + "\n".join([f" - {u}" for u in urls]) + "]"
            doc.metadata["image_urls"] = ",".join(urls)
        else:
            doc.metadata["image_urls"] = ""
        
        # Inject explicit Page & Document name header into chunk text
        doc.page_content = f"[{filename} | Page {page_num}]{image_info}\n" + doc.page_content

    # Split text into chunks
    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=500,
        chunk_overlap=60,
        length_function=len,
    )
    chunks = text_splitter.split_documents(pdf_docs)

    # Embed and store in Chroma
    embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
    db = Chroma.from_documents(
        chunks,
        embeddings,
        persist_directory=CHROMA_PATH
    )

    stats = {
        "filename": filename,
        "pages": len(pdf_docs),
        "chunks": len(chunks),
        "images": total_images
    }
    print(f"Successfully ingested {filename}: {stats}")
    return db, stats

def main():
    pdf_files = glob.glob(os.path.join(DATA_PATH, "*.pdf"))
    if not pdf_files:
        print("No PDF files found in the current directory.")
        return

    for pdf_file in pdf_files:
        ingest_pdf(pdf_file)

if __name__ == "__main__":
    main()
