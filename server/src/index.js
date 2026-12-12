import './env.js';
import { createApp } from './app.js';
import { llmConfig } from './config.js';
import { connectInBackground } from './db.js';

const app = createApp();
const port = Number(process.env.PORT) || 3000;

app.listen(port, () => {
  const llm = llmConfig();
  console.log(`ScamKavach listening on port ${port}`);
  console.log(llm.apiKey ? `[llm] ${llm.model} via ${llm.baseUrl}` : '[llm] LLM_API_KEY not set: explanations use built-in templates');
});

connectInBackground(process.env.MONGODB_URI);
