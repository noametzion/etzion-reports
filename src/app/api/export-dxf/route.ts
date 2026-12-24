import { NextRequest, NextResponse } from 'next/server';
import { spawn } from 'child_process';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const scriptPath = path.join(process.cwd(), 'scripts', 'generate_dxf.py');

    const dxfContent = await new Promise<string>((resolve, reject) => {
      const py = spawn('python3', [scriptPath]);
      let stdout = '';
      let stderr = '';

      py.stdout.on('data', (chunk: Buffer) => { stdout += chunk.toString(); });
      py.stderr.on('data', (chunk: Buffer) => { stderr += chunk.toString(); });
      py.on('close', (code: number) => {
        if (code === 0) resolve(stdout);
        else reject(new Error(stderr || `python exited with code ${code}`));
      });
      py.on('error', reject);

      py.stdin.write(JSON.stringify(body));
      py.stdin.end();
    });

    return new NextResponse(dxfContent, {
      status: 200,
      headers: { 'Content-Type': 'application/dxf' },
    });
  } catch (err) {
    console.error('DXF generation error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
