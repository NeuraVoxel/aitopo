/**
 * glTF fetch seam. The resolved value is an opaque scene root, not a Three.js type.
 */
export interface AssetLoader {
  /**
   * Load a glTF or GLB URI.
   * Resolves to the scene root. Rejects when fetch or parse fails.
   */
  loadGltf(uri: string): Promise<unknown>
}

/** Default loader. One GLTFLoader per call so concurrent loads do not share parser state. */
export function createDefaultAssetLoader(): AssetLoader {
  return {
    async loadGltf(uri: string): Promise<unknown> {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      const loader = new GLTFLoader()
      const gltf = await loader.loadAsync(uri)
      return gltf.scene
    },
  }
}
