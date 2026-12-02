import fs from 'fs';

let content = fs.readFileSync('src/firebase.ts', 'utf8');
if (!content.includes('setLogLevel')) {
    content = content.replace(
        'import { getFirestore, doc, getDoc, setDoc, onSnapshot, updateDoc } from "firebase/firestore";',
        'import { getFirestore, doc, getDoc, setDoc, onSnapshot, updateDoc, setLogLevel } from "firebase/firestore";\nsetLogLevel("error");'
    );
    fs.writeFileSync('src/firebase.ts', content);
}
