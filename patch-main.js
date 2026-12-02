import fs from 'fs';

let content = fs.readFileSync('src/main.tsx', 'utf8');

const patch = `
const originalConsoleError = console.error;
console.error = (...args) => {
  if (typeof args[0] === 'string' && (args[0].includes('quota') || args[0].includes('resource-exhausted') || args[0].includes('Quota limit exceeded'))) {
    return; // Ignore Firebase quota errors
  }
  if (args[0] && args[0].code === 'resource-exhausted') {
    return;
  }
  if (typeof args[1] === 'string' && (args[1].includes('quota') || args[1].includes('resource-exhausted'))) {
    return;
  }
  if (args[0] && args[0].message && args[0].message.includes('Quota')) {
    return;
  }
  originalConsoleError(...args);
};
`;

if (!content.includes('originalConsoleError')) {
    content = content.replace("import App from './App.tsx'", "import App from './App.tsx'\n" + patch);
    fs.writeFileSync('src/main.tsx', content);
}
