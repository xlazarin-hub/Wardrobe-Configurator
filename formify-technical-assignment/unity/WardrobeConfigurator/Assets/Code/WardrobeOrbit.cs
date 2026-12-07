using UnityEngine;

namespace Formify
{
    internal sealed class WardrobeOrbit
    {
        private readonly Camera camera;
        private readonly Transform target;
        private Vector2 previousMouse;
        private bool dragging;
        private float azimuth;
        private float elevation;
        private float distance;
        private Vector3 closetSize;

        public WardrobeOrbit(Camera camera, Transform target)
        {
            this.camera = camera;
            this.target = target;
            Vector3 offset = camera.transform.position - target.position;
            distance = offset.magnitude;
            azimuth = Mathf.Atan2(offset.x, -offset.z) * Mathf.Rad2Deg;
            elevation = Mathf.Asin(offset.y / distance) * Mathf.Rad2Deg;
        }

        public void Fit(Vector3 size, bool resetDistance)
        {
            closetSize = size;
            float tangent = Mathf.Tan(camera.fieldOfView * 0.5f * Mathf.Deg2Rad);
            float verticalDistance = size.y / (1.64f * tangent);
            float horizontalDistance = size.x / (1.64f * tangent * camera.aspect);
            float fitDistance = Mathf.Max(verticalDistance, horizontalDistance) + size.z * 0.5f;
            distance = resetDistance ? fitDistance : Mathf.Max(distance, fitDistance);
            Apply();
        }

        public void Update(Rect blockedByUi)
        {
            Vector2 mouse = Input.mousePosition;
            bool overUi = blockedByUi.Contains(new Vector2(mouse.x, Screen.height - mouse.y));
            if (Input.GetMouseButtonDown(0)) dragging = !overUi;
            if (!Input.GetMouseButton(0) || !Application.isFocused) dragging = false;

            Vector2 delta = mouse - previousMouse;
            previousMouse = mouse;
            float scroll = overUi ? 0f : Input.mouseScrollDelta.y;
            if (!dragging && Mathf.Approximately(scroll, 0)) return;

            if (dragging)
            {
                float sensitivity = 180f / Mathf.Max(1, camera.pixelHeight);
                azimuth = Mathf.Clamp(azimuth - delta.x * sensitivity, -20f, 51.4f);
                elevation = Mathf.Clamp(elevation - delta.y * sensitivity, 0f, 30f);
            }

            if (!Mathf.Approximately(scroll, 0))
            {
                float minimum = Mathf.Max(1.1f, Mathf.Max(closetSize.x, closetSize.y) * 0.72f);
                float maximum = Mathf.Max(7f, distance);
                distance = Mathf.Clamp(distance * Mathf.Exp(-scroll * 0.13f), minimum, maximum);
            }
            Apply();
        }

        private void Apply()
        {
            float yaw = azimuth * Mathf.Deg2Rad;
            float pitch = elevation * Mathf.Deg2Rad;
            float horizontal = Mathf.Cos(pitch);
            var offset = new Vector3(Mathf.Sin(yaw) * horizontal, Mathf.Sin(pitch), -Mathf.Cos(yaw) * horizontal);
            camera.transform.SetPositionAndRotation(target.position + offset * distance, Quaternion.LookRotation(-offset));
        }
    }
}
