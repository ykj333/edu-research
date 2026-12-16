export default {
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
          },
        ],
      },
      {
        source: "/api",
        headers: [{ key: "Cache-Control", value: "private, no-store" }],
      },
    ];
  },
  serverExternalPackages: [
    "@prisma/client",
    "@citation-js/core",
    "@citation-js/plugin-csl",
    "@citation-js/plugin-ris",
    "@citation-js/plugin-bibtex",
    "exceljs",
    "docx",
  ],
};
