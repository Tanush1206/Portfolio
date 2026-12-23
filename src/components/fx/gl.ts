/**
 * Compiles and links a program, or throws with the driver's own message.
 * `at` looks a uniform up once and remembers it. `capture` names a varying
 * to write back through transform feedback.
 */
export const build = (gl: WebGL2RenderingContext, vertex: string, fragment: string, capture?: string) => {
  const program = gl.createProgram();
  if (!program) throw new Error('no program');
  [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ].forEach(([type, source]) => {
    const shader = gl.createShader(type as number);
    if (!shader) throw new Error('no shader');
    gl.shaderSource(shader, source as string);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader failed');
    }
    gl.attachShader(program, shader);
  });
  gl.bindAttribLocation(program, 0, 'a_dot');
  gl.bindAttribLocation(program, 1, 'a_state');
  gl.bindAttribLocation(program, 2, 'a_eye');
  if (capture) gl.transformFeedbackVaryings(program, [capture], gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'link failed');
  }
  const uniforms = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    at: (name: string) => {
      if (!uniforms.has(name)) uniforms.set(name, gl.getUniformLocation(program, name));
      return uniforms.get(name) ?? null;
    },
  };
};

export const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => image.decode().then(() => resolve(image), reject);
    image.onerror = reject;
    image.src = src;
  });
