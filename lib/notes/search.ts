/**
 * 검색어를 PostgREST or() 필터에 안전하게 넣을 수 있게 다듬는다.
 * 쉼표·괄호·따옴표·역슬래시·와일드카드(% _ *)는 필터 문법을 깨므로 공백으로 바꾼다.
 */
export function sanitizeSearchTerm(input: string | undefined | null): string {
  return (input ?? "")
    .replace(/[,()"'\\%_*:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/**
 * Postgres 배열 리터럴 '{"a","b"}' — 값마다 큰따옴표로 감싸고 \ 와 " 를 이스케이프한다.
 * supabase-js 의 contains(배열)는 값을 그대로 이어 붙여 쉼표·중괄호가 든 태그에서 깨지므로 직접 만든다.
 */
export function toPgArrayLiteral(values: string[]): string {
  return `{${values.map((v) => `"${v.replace(/[\\"]/g, (c) => `\\${c}`)}"`).join(",")}}`;
}
