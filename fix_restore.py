import re

with open("src/App.tsx", "r") as f:
    content = f.read()

old_auth = """          const snap = await getDoc(doc(db, "users", currentUser.uid));
          if (snap.exists()) {
            const s = snap.data();
            setGoals(s.goals || []);"""

new_auth = """          const snap = await getDoc(doc(db, "users", currentUser.uid));
          if (snap.exists()) {
            const s = snap.data();
            
            // 데이터 날아감 방지: 클라우드의 데이터가 비어있다면, 로컬 스토리지에 데이터가 있는지 확인
            const cloudGoals = s.goals || [];
            const localStr = await storageHelper.get(STORAGE_KEY);
            if (cloudGoals.length === 0 && localStr) {
                const localData = JSON.parse(localStr);
                if (localData.goals && localData.goals.length > 0) {
                    console.log("클라우드 데이터가 비어있어 로컬 데이터를 유지합니다.");
                    setIsFetchingCloud(false);
                    return;
                }
            }

            setGoals(cloudGoals);"""

content = content.replace(old_auth, new_auth)

with open("src/App.tsx", "w") as f:
    f.write(content)
