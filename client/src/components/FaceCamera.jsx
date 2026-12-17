import { useState } from "react";
import Webcam from "react-webcam";
import { IconCamera } from "./Icons";

// Mismas proporciones con las que se tomaron las fotos de registro
const VIDEO_CONSTRAINTS = { width: 500, height: 500, facingMode: "user" };

/**
 * Cámara con una guía ovalada para la cara.
 * La vista se muestra en espejo (más natural), pero la foto se guarda sin voltear:
 * así coincide con las fotos con las que se entrenó el modelo.
 */
export function FaceCamera({ webcamRef, photo, active, onReady, overlay }) {
  const [cameraError, setCameraError] = useState(false);

  return (
    <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-slate-900">
      {photo && !active ? (
        <img src={photo} alt="Foto capturada" className="h-full w-full object-cover -scale-x-100" />
      ) : active && !cameraError ? (
        <Webcam
          ref={webcamRef}
          audio={false}
          screenshotFormat="image/jpeg"
          screenshotQuality={0.92}
          forceScreenshotSourceSize
          videoConstraints={VIDEO_CONSTRAINTS}
          onUserMedia={() => onReady?.(true)}
          onUserMediaError={() => {
            setCameraError(true);
            onReady?.(false);
          }}
          className="h-full w-full object-cover -scale-x-100"
        />
      ) : (
        <div className="grid h-full place-items-center p-6 text-center text-slate-300">
          <div>
            <IconCamera className="mx-auto mb-3 h-10 w-10 text-slate-500" />
            {cameraError ? (
              <p className="text-sm">
                No pudimos acceder a la cámara. Permite el acceso en tu navegador y recarga la página.
              </p>
            ) : (
              <p className="text-sm">La cámara se activará aquí.</p>
            )}
          </div>
        </div>
      )}

      {/* Guía: óvalo para la cara con el resto atenuado */}
      {active && !cameraError && (
        <div
          className="pointer-events-none absolute left-[22%] right-[22%] top-[12%] bottom-[14%] rounded-[50%] border-[3px] border-dashed border-white/80 shadow-[0_0_0_999px_rgba(15,23,42,0.35)]"
          aria-hidden="true"
        />
      )}

      {overlay}
    </div>
  );
}
