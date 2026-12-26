'use strict';
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const idPath = path.join(root, 'frontend/i18n/id.json');
const enPath = path.join(root, 'frontend/i18n/en.json');

async function translate(text) {
  if (!process.env.I18N_API_KEY) return text;
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.I18N_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: 'gpt-4o-mini', messages: [
      { role: 'system', content: 'Translate Indonesian UI strings to concise English. Return only the translation.' },
      { role: 'user', content: text }
    ], temperature: 0 })
  });
  if (!response.ok) throw new Error('Translation API failed: ' + response.status);
  const data = await response.json();
  return data.choices[0].message.content.trim();
}

async function main() {
  const id = JSON.parse(fs.readFileSync(idPath, 'utf8'));
  const en = fs.existsSync(enPath) ? JSON.parse(fs.readFileSync(enPath, 'utf8')) : {};
  for (const key of Object.keys(id)) {
    if (Object.prototype.hasOwnProperty.call(en, key)) continue;
    en[key] = await translate(id[key]);
  }
  fs.writeFileSync(enPath, JSON.stringify(en, null, 2) + '\n');
}
main().catch(function(error) { console.error(error.message); process.exitCode = 1; });
