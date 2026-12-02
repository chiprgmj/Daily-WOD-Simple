import fs from 'fs';

let content = fs.readFileSync('src/App.tsx', 'utf8');

const oldSuggest = `      const data = await response.json();
      if (data.quest) {
        setEditName(data.quest.name);
        setEditMin(data.quest.minutes);
        setEditReason(data.quest.reason || "가이드 추천 퀘스트");
        if (data.quest.action) setEditAction(data.quest.action);
        showToast("가이드의 조언이 반영되었습니다.");
      }
    } catch (e) {
      showToast("조언을 가져오는데 실패했습니다.");
    } finally {`;

const newSuggest = `      const data = await response.json();
      if (data.quest) {
        setEditName(data.quest.name);
        setEditMin(data.quest.minutes);
        setEditReason(data.quest.reason || "가이드 추천 퀘스트");
        if (data.quest.action) setEditAction(data.quest.action);
        showToast("가이드의 조언이 반영되었습니다.");
      } else if (data.error) {
        showToast("길드 가이드가 바쁩니다. 잠시 후 다시 시도해주세요. (AI 모델 혼잡)");
      }
    } catch (e) {
      showToast("조언을 가져오는데 실패했습니다.");
    } finally {`;

content = content.replace(oldSuggest, newSuggest);
fs.writeFileSync('src/App.tsx', content);
