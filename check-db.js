import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, getDocs } from "firebase/firestore";

const config = {
  projectId: "semiotic-coil-0dpgw",
  appId: "1:1006345114106:web:a33abb945e8cafdab89443",
  apiKey: "AIzaSyDPN_ck_fuaPQ4zjpsHAKddIY4vzbC7u5o",
  authDomain: "semiotic-coil-0dpgw.firebaseapp.com",
};

const app = initializeApp(config);
const db = getFirestore(app, "ai-studio-dailyquestwod-5a7c1dfe-0328-445d-a245-16fb4391de17");

async function run() {
    try {
        const users = await getDocs(collection(db, "users"));
        console.log(`Found ${users.size} users.`);
        users.forEach(doc => {
            const data = doc.data();
            console.log("User:", doc.id);
            console.log("Goals:", data.goals?.length || 0);
            console.log("Days:", Object.keys(data.days || {}).length);
        });
    } catch (e) {
        console.error(e.message);
    }
}
run();
