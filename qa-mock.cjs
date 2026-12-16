const fetchOriginal = global.fetch;
global.fetch = async (input, opts) => {
  if (String(input).startsWith("https://api.scispace.com/")) {
    const k = new Headers(opts.headers).get("api-key");
    const q = JSON.parse(opts.body).query;
    if (q === "error") return Response.json({ echo: k }, { status: 401 });
    if (q === "echo") return Response.json({ data: [{ title: k }] });
    return Response.json({
      data: [
        {
          id: "test" + q,
          title:
            (k === process.env.SCISPACE_API_KEY ? "Shared " : "Private ") + q,
          authors: { data: [{ name: "Sue Kim" }] },
          year: 2024,
          abstract: "Example abstract",
          journal: { name: "Education" },
          doi: "10.1000/" + q,
        },
      ],
    });
  }
  return fetchOriginal(input, opts);
};
