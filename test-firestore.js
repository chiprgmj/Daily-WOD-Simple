import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, getDoc } from "firebase/firestore";

const config = {
  projectId: "semiotic-coil-0dpgw",
  appId: "1:1006345114106:web:a33abb945e8cafdab89443",
  apiKey: "AIzaSyDPN_ck_fuaPQ4zjpsHAKddIY4vzbC7u5o",
  authDomain: "semiotic-coil-0dpgw.firebaseapp.com",
};

const app = initializeApp(config);
const db = getFirestore(app, "ai-studio-dailyquestwod-5a7c1dfe-0328-445d-a245-16fb4391de17");

async function test() {
    try {
        console.log("Testing Firestore...");
        // Note: Without auth, this might fail due to rules, but we want to see if it connects!
        const d = await getDoc(doc(db, "users", "test-user"));
        console.log("Result:", d.exists());
    } catch (e) {
        console.error("Error:", e.message);
    }
}
test();
