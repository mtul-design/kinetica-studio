// Common adapter contract for creative engines. The Director/pipeline only talks to this interface.
//
// Lifecycle:
//   health()   -> is the engine installed and usable?
//   validate() -> reject unsupported scene specs before doing any work
//   generate() -> produce engine source/project artifacts (e.g. .blend file); no-op for code-driven Remotion
//   prepare()  -> create working dirs / resolve inputs
//   render()   -> render the scene clip to renders/scenes/<sceneId>.mp4 (resumable internally)
//   preview()  -> single-frame preview for quick review
//   export()   -> final scene deliverable for assembly (defaults to render)
//   getStatus()-> per-scene status for a running job
//   cleanup()  -> remove scene intermediates on request (never called automatically for successful scenes)
export class MotionEngineAdapter {
  constructor(engine) {
    this.engine = engine;
  }

  async health(_config) {
    throw new Error(`${this.engine}: health() is not implemented`);
  }

  validate(_scene, _context = {}) {
    throw new Error(`${this.engine}: validate() is not implemented`);
  }

  async generate(_projectDir, _scene, _context = {}) {}

  async prepare(_projectDir, _scene, _context = {}) {}

  async render(_projectDir, _scene, _context = {}) {
    throw new Error(`${this.engine}: render() is not implemented`);
  }

  async preview(_projectDir, _scene, _context = {}) {
    throw new Error(`${this.engine}: preview() is not implemented`);
  }

  async export(projectDir, scene, context = {}) {
    return this.render(projectDir, scene, context);
  }

  getStatus(job, sceneId) {
    return job?.scenes?.[sceneId]?.status ?? 'unknown';
  }

  async cleanup(_projectDir, _scene, _context = {}) {}
}

export class EngineUnavailableError extends Error {
  constructor(engine, reason) {
    super(`${engine} engine is unavailable: ${reason}`);
    this.name = 'EngineUnavailableError';
    this.engine = engine;
  }
}
