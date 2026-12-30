// Conservative guard for user-entered names/advice; no automatic claim that all
// free conversation or arbitrary obfuscated text can be moderated.
export function familyTextAllowed(value){
  if(typeof value!=='string')return false;
  const x=value.normalize('NFKC').toLowerCase().replace(/ё/g,'е');
  const tokens=x.match(/[\p{L}\p{N}]+/gu)||[];
  const bad=/^(?:бля(?:д|т|ха|$)|пизд|ху(?:й|е|и|я)|еб(?:а|л|у|н|е|$)|заеб|наеб|выеб|отъеб|подъеб|долбоеб|съеб|нахуй|похуй|херн|хрен|дерьм|говн|сран|fuck|shit|bitch|porn|cunt|сука$|суки$|мудак|гандон|порно|секс(?:уальн|$))/u;
  return !tokens.some(t=>bad.test(t))&&!bad.test(tokens.join(''));
}
