import {randomInt} from "node:crypto";

// The number identifies a waiting browser, never a player's hand. Only the
// leader can pair that browser with an offline seat after checking in person.
export function createSeatReturn() {
  const waiting = new Map();
  const invalid = "Код не найден. Проверь цифры на новом телефоне.";
  const get = (token, gameId, now) => {
    const entry = waiting.get(token);
    if (!entry || entry.gameId !== gameId || now >= entry.expires) {
      waiting.delete(token);
      return null;
    }
    return entry;
  };
  return {
    forget: token => waiting.delete(token),
    clear: () => waiting.clear(),
    current(token, gameId, now) {
      const entry = get(token, gameId, now);
      return entry && {code: entry.code, expires: entry.expires};
    },
    issue(token, gameId, now) {
      if (get(token, gameId, now)) return;
      const used = new Set(Array.from(waiting.values(), item => item.code));
      let code;
      do { code = String(randomInt(100000, 1000000)); } while (used.has(code));
      waiting.set(token, {code, gameId, expires: now + 120000});
    },
    take(code, gameId, now) {
      if (typeof code !== "string" || !/^\d{6}$/.test(code)) throw Error(invalid);
      for (const [token, entry] of waiting) {
        if (entry.code !== code || !get(token, gameId, now)) continue;
        waiting.delete(token);
        return token;
      }
      throw Error(invalid);
    }
  };
}
