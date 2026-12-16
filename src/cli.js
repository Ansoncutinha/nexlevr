'use strict';

const readline = require('node:readline/promises');
const { stdin: input, stdout: output } = require('node:process');
const { loadEnvFile } = require('./env');
const { runToolUseLoop } = require('./agent');

loadEnvFile();

async function main() {
  const argPrompt = process.argv.slice(2).join(' ').trim();

  if (argPrompt) {
    const res = await runToolUseLoop(argPrompt);
    for (const s of res.steps) {
      console.log(`[Step ${s.step} · ${s.phase}] ${s.title}`);
    }
    console.log(`\nAssistant (${res.model}): ${res.answer}`);
    return;
  }

  console.log('Tool-Using AI Product Price Assistant (data/products.json)');
  console.log("Ask about any product price, compare items, or type 'exit' to quit.\n");

  const rl = readline.createInterface({ input, output });
  try {
    while (true) {
      const question = (await rl.question('You: ')).trim();
      if (!question || question.toLowerCase() === 'exit' || question.toLowerCase() === 'quit') {
        console.log('Goodbye!');
        break;
      }

      const res = await runToolUseLoop(question);
      console.log('');
      for (const s of res.steps) {
        console.log(`  [Step ${s.step} · ${s.phase}] ${s.title}`);
      }
      console.log(`\nAssistant (${res.model}): ${res.answer}\n`);
    }
  } finally {
    rl.close();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
  });
}
