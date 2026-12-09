const out = (lvl: string) => (...a: unknown[]) => console[lvl === "error" ? "error" : "log"](lvl, ...a.map(x => typeof x === "string" ? x : JSON.stringify(x)));
export const logger = { info: out("info"), warn: out("warn"), error: out("error"), debug: () => {}, child: () => logger };
