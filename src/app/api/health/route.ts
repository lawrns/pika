export const dynamic = "force-dynamic";

export async function GET() {
  const buildSha =
    process.env.BUILD_SHA ||
    process.env.COMMIT_REF ||
    process.env.GIT_COMMIT ||
    "development";

  return Response.json(
    {
      status: "ok",
      build_sha: buildSha,
      timestamp: new Date().toISOString(),
      service: "viajaos",
    },
    {
      status: 200,
      headers: {
        "cache-control": "no-store, max-age=0",
        "content-type": "application/json",
      },
    }
  );
}
