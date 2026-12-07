using System;
using System.Collections.Generic;
using UnityEngine;
using Object = UnityEngine.Object;

namespace Formify
{
    [Serializable]
    internal sealed class SavedWardrobePreview
    {
        public string name;
        public float width;
        public float height;
        public float depth;
        public PreviewPiece[] pieces;

        public Vector3 Dimensions => new Vector3(width, height, depth);

        public bool IsValid => width > 0 && height > 0 && depth > 0 && pieces != null && pieces.Length > 0 &&
                               Array.TrueForAll(pieces, piece => piece != null && piece.IsValid);
    }

    [Serializable]
    internal sealed class PreviewPiece
    {
        public string name;
        public string color;
        public float[] position;
        public float[] size;
        public float[] rotation;
        public bool horizontalGrain;
        public bool cylinder;
        public float coat;

        public bool IsValid => position?.Length == 3 && size?.Length == 3 &&
                               Array.TrueForAll(size, value => value > 0);
    }

    internal sealed class WardrobeBuildPreview : IDisposable
    {
        public static readonly int ClearCoatProperty = Shader.PropertyToID("_Coat");
        private readonly Material verticalOak;
        private readonly Material horizontalOak;
        private readonly Dictionary<(string color, bool horizontal, bool metal, float coat), Material> materials = new();
        private readonly Mesh cube = Resources.GetBuiltinResource<Mesh>("Cube.fbx");
        private readonly Mesh cylinder = Resources.GetBuiltinResource<Mesh>("Cylinder.fbx");
        public GameObject Root { get; }

        public WardrobeBuildPreview(Transform parent, Material verticalOak, Material horizontalOak)
        {
            this.verticalOak = verticalOak;
            this.horizontalOak = horizontalOak;
            Root = new GameObject("Saved wardrobe preview");
            Root.SetActive(false);
            Root.transform.SetParent(parent, false);
        }

        public void Assemble(SavedWardrobePreview preview)
        {
            foreach (PreviewPiece piece in preview.pieces)
            {
                var part = new GameObject(piece.name);
                Transform transform = part.transform;
                transform.SetParent(Root.transform, false);
                transform.localPosition = new Vector3(piece.position[0], piece.position[1], -piece.position[2]);
                // Unity's stock cylinder is two units long along its local Y axis.
                transform.localScale = new Vector3(piece.size[0], piece.size[1] / (piece.cylinder ? 2f : 1f), piece.size[2]);
                if (piece.rotation?.Length == 3)
                    transform.localRotation = Quaternion.Euler(-piece.rotation[0], -piece.rotation[1], piece.rotation[2]);
                part.AddComponent<MeshFilter>().sharedMesh = piece.cylinder ? cylinder : cube;
                part.AddComponent<MeshRenderer>().sharedMaterial = GetMaterial(piece);
            }
        }

        private Material GetMaterial(PreviewPiece piece)
        {
            bool solid = !string.IsNullOrEmpty(piece.color);
            var key = (color: piece.color, horizontal: !solid && piece.horizontalGrain, metal: piece.cylinder, coat: piece.coat);
            if (materials.TryGetValue(key, out Material material)) return material;

            material = new Material(key.horizontal ? horizontalOak : verticalOak);
            material.SetFloat(ClearCoatProperty, piece.coat);
            if (solid && ColorUtility.TryParseHtmlString(piece.color, out Color color))
            {
                material.SetFloat("_UseOak", 0f);
                material.SetColor("_SolidColor", color);
            }
            if (piece.cylinder)
            {
                material.SetFloat("_Metallic", 0.38f);
                material.SetFloat("_SolidSmoothness", 0.54f);
            }
            materials.Add(key, material);
            return material;
        }

        public static float ClearCoatAmount(bool enabled, bool oak)
        {
            return enabled ? (oak ? 0.4f : 0.65f) : 0f;
        }

        public void SetClearCoat(bool enabled)
        {
            foreach (var entry in materials)
            {
                if (entry.Key.metal) continue;
                bool oak = string.IsNullOrEmpty(entry.Key.color);
                entry.Value.SetFloat(ClearCoatProperty, ClearCoatAmount(enabled, oak));
            }
        }

        public void Dispose()
        {
            if (Root)
            {
                Root.SetActive(false);
                Object.Destroy(Root);
            }
            foreach (Material material in materials.Values) Object.Destroy(material);
        }
    }
}
