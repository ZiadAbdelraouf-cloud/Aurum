export default {
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["unpdf"],
  async headers() {
    const scripts =
      process.env.NODE_ENV === "development"
        ? "'self' 'unsafe-eval'"
        : "'self'";
    const csp =
      "default-src 'none'; script-src " +
      scripts +
      "; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'";
    return [
      {
        source: "/:path*",
        headers: Object.entries({
          "Content-Security-Policy": csp,
          "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
          "X-Frame-Options": "DENY",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        }).map(([key, value]) => ({ key, value })),
      },
      {
        source: "/colab",
        headers: [
          {
            key: "Content-Security-Policy",
            value: csp.replace(
              "frame-ancestors 'none'",
              "frame-ancestors https://colab.research.google.com https://*.googleusercontent.com",
            ),
          },
        ],
      },
    ];
  },
};
