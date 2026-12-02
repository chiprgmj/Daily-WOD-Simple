import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldPointFix = `              setXp(s.xp || 0);
              let pts = s.points ?? START_POINTS;
              if (!s.starterGrant && pts < START_POINTS) pts = START_POINTS;
              setWeekdayMin(s.weekdayMin || s.dailyMinutes || 90);`;

const newPointFix = `              setXp(s.xp || 0);
              let pts = s.points ?? START_POINTS;
              if (!s.starterGrant && pts < START_POINTS) pts = START_POINTS;
              setPoints(pts); // 누락되었던 setPoints 호출!
              setWeekdayMin(s.weekdayMin || s.dailyMinutes || 90);`;

content = content.replace(oldPointFix, newPointFix);
fs.writeFileSync('src/App.tsx', content);
