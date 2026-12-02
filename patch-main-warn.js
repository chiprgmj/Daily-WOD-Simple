import fs from 'fs';

let content = fs.readFileSync('src/main.tsx', 'utf8');

const patchWarn = `
const originalConsoleWarn = console.warn;
console.warn = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('Using maximum backoff delay')) {
    return;
  }
  if (typeof args[1] === 'string' && args[1].includes('Using maximum backoff delay')) {
    return;
  }
  originalConsoleWarn(...args);
};
`;

if (!content.includes('originalConsoleWarn')) {
    content = content.replace("const originalConsoleError", patchWarn + "\nconst originalConsoleError");
    fs.writeFileSync('src/main.tsx', content);
}
