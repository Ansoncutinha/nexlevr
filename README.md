# Your First Tool-Using AI (Product Price Assistant)

A working tool-using AI script and interactive web site built with **Node.js** and the **Google Gemini API**. The AI model decides when to call a local JavaScript function (`lookup_product_price`) to read prices from [`data/products.json`](data/products.json), and displays every step of the tool-use loop live.

---

## How the Tool-Use Loop Works (Step by Step)

An AI model cannot read files on your computer by itself. Function calling bridges the gap in **4 clear steps**:

### Step 1 — Send the User Prompt + Tool Declaration
Your app sends the user's question (for example, *"How much is the iPhone 15?"*) to Gemini along with a **tool schema** (`TOOL_DECLARATION` in `src/tools.js`) describing `lookup_product_price({ query })`.  
Gemini now knows the function exists, what it does, and what argument (`query`) it expects—without seeing your file directly.

### Step 2 — The AI Decides to Call the Function (`functionCall`)
Instead of guessing a price from memory, Gemini detects that it needs real catalog data and replies with a structured **function call request** instead of plain text:
```json
{
  "functionCall": {
    "name": "lookup_product_price",
    "args": { "query": "iPhone 15" }
  }
}
```

### Step 3 — Your Code Executes the Local Function
Your Node.js code intercepts the `functionCall`, invokes `lookupProductPrice({ query: "iPhone 15" })`, reads `data/products.json`, and gets the matching JSON record (`priceUsd: 699`, `inStock: true`, etc.).

### Step 4 — Return the Result to the AI (`functionResponse`) for the Final Answer
Your app sends the original conversation plus a `functionResponse` message containing the JSON data back to Gemini. Gemini reads the verified local price and writes a natural-language answer grounded in `data/products.json`.  
*(If the user asks to compare two products, Gemini can even repeat Steps 2–3 before finishing Step 4.)*

---

## Project Structure

- [`data/products.json`](data/products.json) — Local product catalog (SKU, category, price, stock, notes)
- [`src/tools.js`](src/tools.js) — `lookupProductPrice` function and Gemini `TOOL_DECLARATION` schema
- [`src/agent.js`](src/agent.js) — 4-step tool-use loop (`runToolUseLoop`) returning the answer and step trace
- [`src/cli.js`](src/cli.js) — Standalone CLI script (`npm run cli`)
- [`src/server.js`](src/server.js) — Web server serving the interactive dashboard on `http://localhost:3040`
- [`public/`](public/index.html) — Frontend UI with live Tool-Use Loop Visualizer and catalog inspector
- [`tests/agent.test.js`](tests/agent.test.js) — Unit & integration tests

---

## Setup & Run

1. Copy `.env.example` to `.env` and set your `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env
   ```
2. **Run the Web Site**:
   ```bash
   npm start
   ```
   Open `http://localhost:3040` in your browser.
3. **Run the CLI Script**:
   ```bash
   npm run cli
   ```
   Or pass a single question directly:
   ```bash
   node src/cli.js "How much is the Sony WH-1000XM5?"
   ```
4. **Run Tests**:
   ```bash
   npm test
   ```
