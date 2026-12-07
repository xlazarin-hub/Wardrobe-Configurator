using System;
using System.Collections;
using UnityEngine;
using UnityEngine.Networking;

namespace Formify
{
    public sealed class WardrobeViewer : MonoBehaviour
    {
        [SerializeField] private Camera previewCamera;
        [SerializeField] private Material verticalOak;
        [SerializeField] private Material horizontalOak;
        [SerializeField] private string serverAddress = "http://localhost:3000";

        private readonly Color panelColor = new(0.09f, 0.10f, 0.095f);
        private readonly Color fieldColor = new(0.15f, 0.16f, 0.15f);
        private readonly Color accentColor = new(0.48f, 0.59f, 0.44f);
        private readonly Color primaryButtonColor = new(0.68f, 0.77f, 0.62f);
        private WardrobeOrbit orbit;
        private WardrobeBuildPreview activePreview;
        private GameObject[] demoBoards;
        private MeshRenderer[] demoRenderers;
        private BuildSummary[] builds = Array.Empty<BuildSummary>();
        private Vector3 wardrobeSize = new(1.4f, 2.1f, 0.55f);
        private Vector2 scroll;
        private string status = "";
        private string activeBuildId;
        private bool menuOpen;
        private bool busy;
        private bool clearCoat;
        private int lastScreenWidth;
        private int lastScreenHeight;
        private GUIStyle labelStyle;
        private GUIStyle buttonStyle;
        private GUIStyle primaryButtonStyle;
        private GUIStyle addressStyle;

        [Serializable]
        private sealed class BuildList
        {
            public BuildSummary[] builds;
        }

        [Serializable]
        private sealed class BuildSummary
        {
            public string id;
            public string name;
            public float[] dimensions;

            public string Dimensions => dimensions?.Length == 3
                ? $"{dimensions[0]:0.#} × {dimensions[1]:0.#} × {dimensions[2]:0.#} cm"
                : "";
        }

        private float PanelWidth => Mathf.Min(320f, Screen.width * 0.48f);
        private float ToggleScale => Mathf.Clamp(Screen.height / 640f, 1f, 1.8f);
        private Rect ToggleRect
        {
            get
            {
                float scale = ToggleScale;
                return new Rect(Screen.width - 192f * scale, 16f * scale, 176f * scale, 44f * scale);
            }
        }
        private Rect PanelRect => new(Screen.width - PanelWidth, 0, PanelWidth, Screen.height);

        private void Awake()
        {
            demoBoards = new GameObject[transform.childCount];
            for (int index = 0; index < demoBoards.Length; index++)
                demoBoards[index] = transform.GetChild(index).gameObject;
            demoRenderers = GetComponentsInChildren<MeshRenderer>(true);
            int coatProperty = WardrobeBuildPreview.ClearCoatProperty;
            clearCoat = Array.Exists(demoRenderers, renderer => renderer.sharedMaterial &&
                renderer.sharedMaterial.HasProperty(coatProperty) && renderer.sharedMaterial.GetFloat(coatProperty) > 0f);
            orbit = new WardrobeOrbit(previewCamera, transform);
            UpdateViewport();
        }

        private void Update()
        {
            if (Screen.width != lastScreenWidth || Screen.height != lastScreenHeight) UpdateViewport();
            orbit.Update(menuOpen ? PanelRect : ToggleRect);
        }

        private void UpdateViewport()
        {
            lastScreenWidth = Screen.width;
            lastScreenHeight = Screen.height;
            float visibleWidth = menuOpen ? 1f - PanelWidth / Mathf.Max(1, Screen.width) : 1f;
            previewCamera.rect = new Rect(0, 0, visibleWidth, 1);
            orbit.Fit(wardrobeSize, false);
        }

        private void OnGUI()
        {
            PrepareStyles();
            if (!menuOpen)
            {
                if (DrawSavedBuildsButton())
                {
                    menuOpen = true;
                    UpdateViewport();
                    if (!busy) StartCoroutine(RequestBuilds());
                }
                return;
            }

            Rect panel = PanelRect;
            DrawSurface(panel, panelColor);
            GUILayout.BeginArea(new Rect(panel.x + 14f, 14f, panel.width - 28f, Mathf.Max(1, panel.height - 28f)));
            GUILayout.BeginHorizontal();
            DrawLabel("Saved builds", 18, FontStyle.Bold);
            GUILayout.FlexibleSpace();
            bool close = DrawButton(GUILayoutUtility.GetRect(32, 28, GUILayout.Width(32)), "×", fieldColor);
            GUILayout.EndHorizontal();
            GUILayout.Space(12);
            Rect coatRect = GUILayoutUtility.GetRect(20, 32, GUILayout.ExpandWidth(true));
            if (DrawButton(coatRect, clearCoat ? "Clear coat  ·  On" : "Clear coat  ·  Off",
                    clearCoat ? new Color(0.26f, 0.34f, 0.25f) : fieldColor))
                SetClearCoat(!clearCoat);
            GUILayout.Space(10);
            DrawLabel("Web app address", 12);
            GUILayout.Space(4);
            Rect addressRect = GUILayoutUtility.GetRect(20, 32, GUILayout.ExpandWidth(true));
            DrawSurface(addressRect, fieldColor);
            serverAddress = GUI.TextField(addressRect, serverAddress, 180, addressStyle);
            GUILayout.Space(6);
            bool refresh = DrawButton(GUILayoutUtility.GetRect(20, 30, GUILayout.ExpandWidth(true)), "Refresh list", fieldColor, !busy);
            GUILayout.Space(8);
            DrawLabel(status, 12, height: 34);
            GUILayout.Space(6);

            scroll = GUILayout.BeginScrollView(scroll, false, false, GUIStyle.none, GUI.skin.verticalScrollbar);
            foreach (BuildSummary build in builds)
            {
                Rect item = GUILayoutUtility.GetRect(20, 52, GUILayout.ExpandWidth(true));
                Color background = activeBuildId == build.id ? new Color(0.26f, 0.34f, 0.25f) : fieldColor;
                if (DrawButton(item, "", background, !busy)) StartCoroutine(RequestBuild(build.id));
                SetLabelStyle(13, FontStyle.Bold);
                GUI.Label(new Rect(item.x + 10, item.y + 5, item.width - 20, 22), build.name, labelStyle);
                SetLabelStyle(11, FontStyle.Normal);
                GUI.Label(new Rect(item.x + 10, item.y + 26, item.width - 20, 18), build.Dimensions, labelStyle);
                GUILayout.Space(5);
            }
            GUILayout.EndScrollView();
            GUILayout.EndArea();

            if (refresh) StartCoroutine(RequestBuilds());
            if (close)
            {
                menuOpen = false;
                UpdateViewport();
            }
        }

        private IEnumerator RequestBuilds() => Request(null);
        private IEnumerator RequestBuild(string id) => Request(id);

        private IEnumerator Request(string id)
        {
            if (!Uri.TryCreate(serverAddress.Trim(), UriKind.Absolute, out Uri server) ||
                !(server.Scheme == Uri.UriSchemeHttps || (server.Scheme == Uri.UriSchemeHttp && server.IsLoopback)) ||
                !string.IsNullOrEmpty(server.Query) || !string.IsNullOrEmpty(server.Fragment))
            {
                status = "Enter a local HTTP or an HTTPS web app address.";
                yield break;
            }
            string endpoint = server.AbsoluteUri.TrimEnd('/') + "/api/configurations?format=unity";
            if (id != null) endpoint += "&id=" + UnityWebRequest.EscapeURL(id);
            busy = true;
            status = id == null ? "Reading saved builds…" : "Loading wardrobe…";

            using var request = UnityWebRequest.Get(endpoint);
            request.timeout = 8;
            request.redirectLimit = 0;
            yield return request.SendWebRequest();
            busy = false;
            if (request.result != UnityWebRequest.Result.Success)
            {
                status = request.responseCode == 0 ? "Start the web app, then refresh the list."
                    : $"The web app returned HTTP {request.responseCode}.";
                yield break;
            }

            try
            {
                if (id == null)
                {
                    BuildList list = JsonUtility.FromJson<BuildList>(request.downloadHandler.text);
                    builds = list?.builds ?? throw new FormatException("Expected the Unity saved builds list.");
                    status = builds.Length == 0 ? "Save a build in the web app to see it here." : "Choose a build to load.";
                }
                else
                {
                    ApplyBuild(id, request.downloadHandler.text);
                }
            }
            catch (Exception error)
            {
                status = "Could not read this response. Check the web app version.";
                Debug.LogWarning($"Formify saved builds: {error.Message}", this);
            }
        }

        private void ApplyBuild(string id, string json)
        {
            SavedWardrobePreview preview = JsonUtility.FromJson<SavedWardrobePreview>(json);
            if (preview == null || !preview.IsValid) throw new FormatException("Invalid wardrobe preview.");

            var nextPreview = new WardrobeBuildPreview(transform, verticalOak, horizontalOak);
            try
            {
                nextPreview.Assemble(preview);
            }
            catch
            {
                nextPreview.Dispose();
                throw;
            }
            activePreview?.Dispose();
            foreach (GameObject board in demoBoards) board.SetActive(false);
            activePreview = nextPreview;
            nextPreview.Root.SetActive(true);
            clearCoat = Array.Exists(preview.pieces, piece => !piece.cylinder && piece.coat > 0f);
            wardrobeSize = preview.Dimensions;
            orbit.Fit(wardrobeSize, true);
            activeBuildId = id;
            status = $"Loaded {preview.name}";
        }

        private void SetClearCoat(bool enabled)
        {
            clearCoat = enabled;
            if (activePreview != null)
            {
                activePreview.SetClearCoat(enabled);
                return;
            }

            int coatProperty = WardrobeBuildPreview.ClearCoatProperty;
            var properties = new MaterialPropertyBlock();
            foreach (MeshRenderer renderer in demoRenderers)
            {
                Material material = renderer.sharedMaterial;
                if (!material || !material.HasProperty(coatProperty)) continue;
                bool oak = material.GetFloat("_UseOak") > 0.5f;
                renderer.GetPropertyBlock(properties);
                properties.SetFloat(coatProperty, WardrobeBuildPreview.ClearCoatAmount(enabled, oak));
                renderer.SetPropertyBlock(properties);
            }
        }

        private void PrepareStyles()
        {
            if (labelStyle != null) return;
            labelStyle = new GUIStyle(GUI.skin.label) { richText = false };
            labelStyle.normal.textColor = new Color(0.92f, 0.93f, 0.91f);
            buttonStyle = new GUIStyle(GUIStyle.none) { alignment = TextAnchor.MiddleCenter, fontSize = 13 };
            buttonStyle.normal.textColor = labelStyle.normal.textColor;
            buttonStyle.hover.textColor = Color.white;
            buttonStyle.active.textColor = Color.white;
            primaryButtonStyle = new GUIStyle(GUIStyle.none)
            {
                alignment = TextAnchor.MiddleCenter,
                fontStyle = FontStyle.Bold,
            };
            Color primaryTextColor = new(0.10f, 0.15f, 0.10f);
            primaryButtonStyle.normal.textColor = primaryButtonStyle.hover.textColor =
                primaryButtonStyle.active.textColor = primaryButtonStyle.focused.textColor = primaryTextColor;
            addressStyle = new GUIStyle(GUIStyle.none)
            {
                alignment = TextAnchor.MiddleLeft, padding = new RectOffset(8, 8, 0, 0), fontSize = 12,
            };
            addressStyle.normal.textColor = addressStyle.focused.textColor = labelStyle.normal.textColor;
        }

        private void SetLabelStyle(int size, FontStyle weight)
        {
            labelStyle.fontSize = size;
            labelStyle.fontStyle = weight;
        }

        private void DrawLabel(string text, int size, FontStyle weight = FontStyle.Normal, float height = 26)
        {
            SetLabelStyle(size, weight);
            labelStyle.wordWrap = true;
            GUILayout.Label(text, labelStyle, GUILayout.Height(height));
            labelStyle.wordWrap = false;
        }

        private bool DrawButton(Rect rect, string label, Color background, bool enabled = true)
        {
            bool hover = enabled && rect.Contains(Event.current.mousePosition);
            DrawSurface(rect, hover ? Color.Lerp(background, accentColor, 0.35f) : background);
            GUI.enabled = enabled;
            bool pressed = GUI.Button(rect, label, buttonStyle);
            GUI.enabled = true;
            return pressed;
        }

        private bool DrawSavedBuildsButton()
        {
            Rect rect = ToggleRect;
            float scale = ToggleScale;
            bool hovered = rect.Contains(Event.current.mousePosition);
            Color background = hovered ? Color.Lerp(primaryButtonColor, Color.white, 0.22f) : primaryButtonColor;
            DrawSurface(rect, background, 7f * scale);
            primaryButtonStyle.fontSize = Mathf.RoundToInt(16f * scale);
            return GUI.Button(rect, "Saved builds   ›", primaryButtonStyle);
        }

        private static void DrawSurface(Rect rect, Color color, float radius = 0f)
        {
            if (Event.current.type == EventType.Repaint)
                GUI.DrawTexture(rect, Texture2D.whiteTexture, ScaleMode.StretchToFill, true, 0f, color, 0f, radius);
        }

        private void OnDestroy()
        {
            activePreview?.Dispose();
        }
    }
}
