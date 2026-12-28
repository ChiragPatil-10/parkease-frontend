import { color, lookAt, Mat4, multiply, normalize, orthographic, perspective, Vec3 } from './gl-math';
import { FLOATS_PER_VERTEX, MeshBuilder } from './mesh-builder';

export interface Mesh {
  vao: WebGLVertexArrayObject;
  count: number;
}
export interface Item {
  mesh: Mesh;
  at: Mat4;
  paint?: Vec3;
}
export interface Camera {
  eye: Vec3;
  target: Vec3;
  /** Half the width, in metres, of the area that has shadows. */
  shadowSize: number;
}

const SHADOW_PIXELS = 2048;
const MAX_PIXEL_RATIO = 1.5;
const FIELD_OF_VIEW = 0.62;
const SUN = normalize([-0.55, -0.5, 0.95]);
const HAZE = color('#d5dce4');
const HEADER = '#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n';

const VERTEX = `layout(location=0)in vec3 position;layout(location=1)in vec3 normal;layout(location=2)in vec3 tint;layout(location=3)in vec2 extra;
uniform mat4 view,model,sunView;uniform vec3 paint;
out vec3 world,n,base;flat out float finish;out vec4 inSun;
void main(){
  vec4 p=model*vec4(position,1);
  world=p.xyz;n=mat3(model)*normal;base=mix(tint,paint,extra.y);finish=extra.x;
  inSun=sunView*vec4(world+normalize(n)*.06,1);
  gl_Position=view*p;
}`;

const FRAGMENT = `in vec3 world,n,base;flat in float finish;in vec4 inSun;out vec4 result;
uniform sampler2DShadow shadows;uniform vec3 sun,haze,eye;
float random(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec3 N=normalize(n),toEye=normalize(eye-world),surface=base;
  float glass=0.,glow=finish>1.5?0.:finish;
  // Windows: a grid on the wall, faded to its average colour far away so that it does not flicker.
  if(finish>1.5&&N.z<.5){
    bool shop=finish>3.5,tower=!shop&&finish>2.5;
    vec2 wall=vec2(abs(N.x)>abs(N.y)?world.y:world.x,world.z+.14);
    vec2 grid=wall/(shop?vec2(4.6,3.6):tower?vec2(1.7,3.3):vec2(2.9,3.3));
    vec2 f=fract(grid),id=floor(grid),soft=fwidth(grid)*.8+.002;
    vec2 low=shop?vec2(.06,.04):tower?vec2(.05,.13):vec2(.24,.26);
    vec2 high=shop?vec2(.94,.74):tower?vec2(.95,.97):vec2(.76,.8);
    vec2 inside=smoothstep(low-soft,low+soft,f)*(1.-smoothstep(high-soft,high+soft,f));
    float far=clamp(max(soft.x,soft.y)*1.6,0.,1.);
    glass=mix(inside.x*inside.y,(high.x-low.x)*(high.y-low.y),far);
    float r=mix(random(id+floor(base.rg*91.)),.5,far);
    vec3 pane=shop?mix(vec3(.12,.1,.08),vec3(.62,.45,.24),r*.6):mix(vec3(.035,.055,.08),vec3(.17,.23,.29),r*r);
    surface=mix(base,pane,glass);
  }
  float lit=1.;vec3 s=inSun.xyz*.5+.5;
  if(s.x>0.&&s.x<1.&&s.y>0.&&s.y<1.){
    lit=0.;
    for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)lit+=texture(shadows,vec3(s.xy+vec2(i,j)/${SHADOW_PIXELS}.,s.z-.0009));
    lit/=9.;
  }
  vec3 sunlight=vec3(.98,.91,.79);
  vec3 light=mix(vec3(.23,.22,.22),vec3(.36,.41,.49),N.z*.5+.5)+sunlight*max(dot(N,sun),0.)*lit;
  float shine=pow(max(dot(N,normalize(sun+toEye)),0.),50.)*.35*lit;
  float mirror=glass*(.12+.5*pow(1.-max(dot(toEye,N),0.),3.));
  vec3 sky=mix(vec3(.25,.27,.29),vec3(.55,.68,.85),smoothstep(-.1,.6,reflect(-toEye,N).z));
  vec3 c=mix(surface*light+shine*sunlight*(.4+glass)+mirror*sky,surface*1.1,glow);
  c=mix(c,haze,smoothstep(230.,480.,length(world-eye)));
  result=vec4(pow(c/(1.+c*.18),vec3(.4545)),1);
}`;

const SHADOW_VERTEX = `layout(location=0)in vec3 position;uniform mat4 view,model;void main(){gl_Position=view*model*vec4(position,1);}`;

/** Draws meshes with one sun and its shadows on a WebGL 2 canvas. */
export class Renderer {
  private readonly main: WebGLProgram;
  private readonly depth: WebGLProgram;
  private readonly shadowBuffer: WebGLFramebuffer;
  private readonly uniforms = new Map<string, WebGLUniformLocation | null>();
  private view: Mat4 = new Float32Array(16);

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly canvas: HTMLCanvasElement,
  ) {
    this.main = this.program(VERTEX, FRAGMENT);
    this.depth = this.program(SHADOW_VERTEX, 'void main(){}');
    this.shadowBuffer = this.createShadowBuffer();
  }

  upload(builder: MeshBuilder): Mesh {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.data), gl.STATIC_DRAW);
    [3, 3, 3, 2].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, i * 12);
    });
    return { vao, count: builder.data.length / FLOATS_PER_VERTEX };
  }

  /** shiftX: see perspective(). Returns false while the canvas has no size. */
  draw(items: Item[], camera: Camera, shiftX: number): boolean {
    const { gl, canvas } = this;
    const ratio = Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) return false;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const [x, y] = camera.target;
    const sunView = multiply(
      orthographic(camera.shadowSize, 1, 260),
      lookAt([x + SUN[0] * 130, y + SUN[1] * 130, SUN[2] * 130], [x, y, 0]),
    );

    gl.enable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowBuffer);
    gl.viewport(0, 0, SHADOW_PIXELS, SHADOW_PIXELS);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth);
    gl.uniformMatrix4fv(this.uniform(this.depth, 'view'), false, sunView);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1.5, 3);
    this.drawItems(this.depth, items);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // A narrow screen gets a wider view, so that the same streets fit.
    const aspect = width / height;
    const widen = aspect < 1.35 ? Math.min(1.35 / aspect, 1.9) : 1;
    const fov = 2 * Math.atan(Math.tan(FIELD_OF_VIEW / 2) * widen);
    this.view = multiply(perspective(fov, aspect, 0.5, 700, shiftX), lookAt(camera.eye, camera.target));

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    const [r, g, b] = HAZE.map((v) => (v / (1 + v * 0.18)) ** 0.4545);
    gl.clearColor(r, g, b, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.main);
    gl.uniformMatrix4fv(this.uniform(this.main, 'view'), false, this.view);
    gl.uniformMatrix4fv(this.uniform(this.main, 'sunView'), false, sunView);
    gl.uniform3fv(this.uniform(this.main, 'sun'), SUN);
    gl.uniform3fv(this.uniform(this.main, 'haze'), HAZE);
    gl.uniform3fv(this.uniform(this.main, 'eye'), camera.eye);
    this.drawItems(this.main, items);
    return true;
  }

  /** Where a point of the last picture is on the canvas, in CSS pixels. Null when it is behind the camera. */
  project([x, y, z]: Vec3): { x: number; y: number } | null {
    const m = this.view;
    const row = (r: number) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
    const w = row(3);
    if (w <= 0) return null;
    return {
      x: ((row(0) / w) * 0.5 + 0.5) * this.canvas.clientWidth,
      y: (0.5 - (row(1) / w) * 0.5) * this.canvas.clientHeight,
    };
  }

  /** Gives the graphics memory back. */
  dispose(): void {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private drawItems(program: WebGLProgram, items: Item[]): void {
    const gl = this.gl;
    const model = this.uniform(program, 'model');
    const paint = program === this.main ? this.uniform(program, 'paint') : null;
    for (const item of items) {
      gl.uniformMatrix4fv(model, false, item.at);
      if (paint) gl.uniform3fv(paint, item.paint ?? [1, 1, 1]);
      gl.bindVertexArray(item.mesh.vao);
      gl.drawArrays(gl.TRIANGLES, 0, item.mesh.count);
    }
  }

  private uniform(program: WebGLProgram, name: string): WebGLUniformLocation | null {
    const key = (program === this.main ? 'main ' : 'depth ') + name;
    let location = this.uniforms.get(key);
    if (location === undefined) {
      location = this.gl.getUniformLocation(program, name);
      this.uniforms.set(key, location);
    }
    return location;
  }

  private program(vertex: string, fragment: string): WebGLProgram {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error('No shader');
      gl.shaderSource(shader, HEADER + source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) ?? 'Shader error');
    }
    return program;
  }

  private createShadowBuffer(): WebGLFramebuffer {
    const gl = this.gl;
    const buffer = gl.createFramebuffer();
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW_PIXELS, SHADOW_PIXELS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.drawBuffers([gl.NONE]);
    return buffer;
  }
}
