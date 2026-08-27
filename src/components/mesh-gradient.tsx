"use client";
import React, { useEffect, useRef } from "react";

/* Adapted from 21st.dev "Mesh Gradient Shader" (nlace-com) — recolored to PIKA palette */
const VERT = "attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }";

const FRAG = [
  "precision highp float;",
  "uniform vec2 u_res; uniform float u_time; uniform float u_speed; uniform float u_intensity; uniform float u_grain;",
  // PIKA: deep night navy, electric blue, orange, lime
  "const vec3 C_DEEP    = vec3(0.063,0.098,0.153);",
  "const vec3 C_BLUE    = vec3(0.090,0.263,0.843);",
  "const vec3 C_ORANGE  = vec3(1.000,0.361,0.208);",
  "const vec3 C_ELECTRIC= vec3(0.310,0.459,1.000);",
  "float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }",
  "float grain(vec2 uv){ return hash(uv*vec2(1031.0,1973.0)+fract(u_time)); }",
  "void main(){",
  "  vec2 uv = gl_FragCoord.xy/u_res.xy;",
  "  float t = u_time*0.16*u_speed;",
  "  vec2 p0=vec2(0.78+0.16*sin(t*1.1), 0.28+0.14*cos(t*0.9));",
  "  vec2 p1=vec2(0.24+0.14*cos(t*0.8), 0.22+0.16*sin(t*1.2));",
  "  vec2 p2=vec2(0.56+0.18*sin(t*0.7), 0.72+0.12*cos(t*0.85));",
  "  float e=1.9;",
  "  float w0=pow(1.0/(distance(uv,p0)+0.05),e);",
  "  float w1=pow(1.0/(distance(uv,p1)+0.05),e);",
  "  float w2=pow(1.0/(distance(uv,p2)+0.05),e);",
  "  float ws=w0+w1+w2;",
  "  vec3 col=(C_ORANGE*w0 + C_BLUE*w1 + C_ELECTRIC*w2)/ws;",
  "  col = mix(col, C_DEEP, smoothstep(0.25,1.05,uv.y)*0.55 + smoothstep(0.35,0.0,uv.y)*0.25);",
  "  col += (grain(uv)-0.5)*0.04*u_grain;",
  "  gl_FragColor=vec4(col,1.0);",
  "}",
].join("\n");

export function MeshGradient({
  speed = 6,
  intensity = 2,
  grain = 0.75,
  className,
  style,
}: {
  speed?: number;
  intensity?: number;
  grain?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramsRef = useRef({ speed, intensity, grain });
  useEffect(() => {
    paramsRef.current = { speed, intensity, grain };
  }, [speed, intensity, grain]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", { antialias: true, alpha: false }) as WebGLRenderingContext | null;
    if (!gl) { canvas.style.background = "#101927"; return; }
    const glc: WebGLRenderingContext = gl;

    function compile(type: number, src: string) {
      const s = gl!.createShader(type)!;
      gl!.shaderSource(s, src);
      gl!.compileShader(s);
      if (!gl!.getShaderParameter(s, gl!.COMPILE_STATUS)) console.error(gl!.getShaderInfoLog(s));
      return s;
    }
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aLoc = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(aLoc);
    gl.vertexAttribPointer(aLoc, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uSpeed = gl.getUniformLocation(prog, "u_speed");
    const uInt = gl.getUniformLocation(prog, "u_intensity");
    const uGrain = gl.getUniformLocation(prog, "u_grain");

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(canvas!.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas!.clientHeight * dpr));
      if (canvas!.width !== w || canvas!.height !== h) { canvas!.width = w; canvas!.height = h; }
    }
    window.addEventListener("resize", resize);
    const t0 = performance.now();
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0 });
    io.observe(canvas);
    function frame() {
      if (visible) {
        resize();
        gl!.viewport(0, 0, gl!.drawingBufferWidth, gl!.drawingBufferHeight);
        gl!.uniform2f(uRes, gl!.drawingBufferWidth, gl!.drawingBufferHeight);
        gl!.uniform1f(uTime, (performance.now() - t0) / 1000);
        const p = paramsRef.current;
        gl!.uniform1f(uSpeed, p.speed);
        gl!.uniform1f(uInt, p.intensity);
        gl!.uniform1f(uGrain, p.grain);
        gl!.drawArrays(glc.TRIANGLES, 0, 3);
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); io.disconnect(); };
  }, []);

  return (
    <canvas ref={canvasRef} aria-hidden className={className} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", ...style }} />
  );
}
export default MeshGradient;
