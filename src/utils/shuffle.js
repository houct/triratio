// Fisher–Yates 洗牌，避免隨機排序的偏差，也不改動共用題庫。
const shuffleInPlace = (items) => {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
};
const shuffle = (items) => shuffleInPlace([...items]);

export { shuffle, shuffleInPlace };
