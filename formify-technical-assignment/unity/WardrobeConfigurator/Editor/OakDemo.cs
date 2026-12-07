using System;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;

namespace Formify.Editor
{
    public static class OakDemo
    {
        [MenuItem("Formify/Create or Open Oak Demo")]
        public static void CreateOrOpen()
        {
            const string scenePath = "Assets/Scenes/OakDemo.unity";
            if (AssetDatabase.LoadAssetAtPath<SceneAsset>(scenePath) != null)
            {
                if (Application.isBatchMode || EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                    EditorSceneManager.OpenScene(scenePath);
                return;
            }

            Shader oak = Shader.Find("Formify/Procedural Oak");
            if (oak == null || ShaderUtil.ShaderHasError(oak))
                throw new InvalidOperationException("The procedural oak shader did not import successfully.");
            if (!Application.isBatchMode && !EditorSceneManager.SaveCurrentModifiedScenesIfUserWantsTo())
                return;

            EnsureFolder("Scenes");
            EnsureFolder("Materials");
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);
            PlayerSettings.colorSpace = ColorSpace.Linear;
            Material vertical = CreateMaterial(oak, "VerticalOak", false);
            Material horizontal = CreateMaterial(oak, "HorizontalOak", true);

            Transform wardrobe = new GameObject("Wardrobe").transform;
            const float width = 1.4f;
            const float height = 2.1f;
            const float depth = 0.55f;
            const float thickness = 0.018f;
            float innerWidth = width - 2 * thickness;
            float innerHeight = height - 2 * thickness;

            AddBoard(wardrobe, "Left", vertical, new Vector3(thickness, height, depth),
                new Vector3(-(width - thickness) / 2, 0, 0));
            AddBoard(wardrobe, "Right", vertical, new Vector3(thickness, height, depth),
                new Vector3((width - thickness) / 2, 0, 0));
            AddBoard(wardrobe, "Top", horizontal, new Vector3(innerWidth, thickness, depth),
                new Vector3(0, (height - thickness) / 2, 0));
            AddBoard(wardrobe, "Bottom", horizontal, new Vector3(innerWidth, thickness, depth),
                new Vector3(0, -(height - thickness) / 2, 0));
            AddBoard(wardrobe, "Back", vertical, new Vector3(innerWidth, innerHeight, thickness),
                new Vector3(0, 0, (depth - thickness) / 2));

            Camera camera = new GameObject("Camera").AddComponent<Camera>();
            camera.transform.position = new Vector3(2.7f, 1.65f, -3.4f);
            camera.transform.LookAt(Vector3.zero);
            camera.fieldOfView = 40;
            camera.clearFlags = CameraClearFlags.SolidColor;
            camera.backgroundColor = new Color32(238, 233, 225, 255);

            Light key = new GameObject("Key Light").AddComponent<Light>();
            key.type = LightType.Directional;
            key.intensity = 1.15f;
            key.shadows = LightShadows.Soft;
            key.transform.rotation = Quaternion.LookRotation(new Vector3(-2, -4, 3));
            RenderSettings.ambientMode = AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.6f, 0.58f, 0.55f);

            if (!EditorSceneManager.SaveScene(scene, scenePath))
                throw new InvalidOperationException("Could not save the oak demo scene.");
            AssetDatabase.SaveAssets();
            Selection.activeGameObject = wardrobe.gameObject;
            Debug.Log("Formify oak demo saved to " + scenePath);
        }

        private static void EnsureFolder(string name)
        {
            if (!AssetDatabase.IsValidFolder("Assets/" + name))
                AssetDatabase.CreateFolder("Assets", name);
        }

        private static Material CreateMaterial(Shader shader, string name, bool horizontal)
        {
            string path = "Assets/Materials/" + name + ".mat";
            Material existing = AssetDatabase.LoadAssetAtPath<Material>(path);
            if (existing != null) return existing;

            var material = new Material(shader);
            material.SetFloat("_HorizontalGrain", horizontal ? 1 : 0);
            AssetDatabase.CreateAsset(material, path);
            return material;
        }

        private static void AddBoard(Transform wardrobe, string name, Material material, Vector3 size, Vector3 position)
        {
            GameObject board = GameObject.CreatePrimitive(PrimitiveType.Cube);
            board.name = name;
            board.transform.SetParent(wardrobe, false);
            board.transform.localScale = size;
            board.transform.localPosition = position;
            board.GetComponent<MeshRenderer>().sharedMaterial = material;
        }
    }
}
