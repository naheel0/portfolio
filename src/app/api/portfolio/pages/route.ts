import { NextResponse } from "next/server"
import { getProjects } from "@/lib/data"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const projects = await getProjects()

    const projectPages = projects.filter(p => p.showDetailPage).map(p => ({
        path: `/projects/${p.slug}`,
        label: p.title,
        type: "project" as const,
      }))

    return NextResponse.json(projectPages, {
      headers: {
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    })
  } catch {
    return NextResponse.json([], { status: 500 })
  }
}
