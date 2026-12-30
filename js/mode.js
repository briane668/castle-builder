// 哪一座城。GRAND：照參考圖重新蓋的雙層大城堡，是打開網址的預設。加 ?old=1（或大軍測試 ?horde=）是原本從木寨開始的遊戲，畫面和存檔都原封不動。
// 在 Node 裡預設是原本的遊戲，要測新城先設 globalThis.GRAND = 1。
const q = globalThis.location ? new URLSearchParams(location.search) : null;
export const GRAND = q ? !q.has('old') && !q.has('horde') : !!globalThis.GRAND;
/** 新城的城門方塔比規則裡的圓塔往前多出來的深度。 */
export const FRONT = 1.3;
