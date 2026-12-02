import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

// The quota error might also be occurring from the auto-generated data
// or somewhere else. Let's make sure window._quotaExceeded is declared.

if (!content.includes('interface Window {')) {
    content = content.replace('import React, ', 'import React, \n\ndeclare global {\n  interface Window {\n    _quotaExceeded?: boolean;\n  }\n}\n');
    fs.writeFileSync('src/App.tsx', content);
}
