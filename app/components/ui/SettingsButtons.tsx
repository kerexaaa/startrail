import Button from "./common/Button";
import {
  freecamIcon,
  infoIcon,
  minusIcon,
  optionsIcon,
  plusIcon,
  fullscreenIcon,
  smallscreenIcon,
  timeIcon,
  feedbackIcon,
} from "@/app/assets/icons/index";
import { useUIStore } from "@/app/states/useUIStore";
import { usePlanetStore } from "@/app/states/usePlanetStore";
import {
  MIN_ZOOM,
  MAX_ZOOM,
  ZOOM_BUTTON_MULTIPLIER,
  SKY_FOV_BUTTON_STEP,
} from "../../constants/index";
import Icon from "./common/Icon";
import { useSettingsActions } from "@/app/hooks/useSettingsActions";

interface DivProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
}

function SettingsButtons({ children, ...props }: DivProps) {
  const isVisible = useUIStore((s) => s.isVisible);
  const setIsVisible = useUIStore((s) => s.setIsVisible);
  const setIsInfoOpen = useUIStore((s) => s.setIsInfoOpen);
  const setIsFeedbackOpen = useUIStore((s) => s.setIsFeedbackOpen);
  const isMobileTimeControllerOpen = useUIStore(
    (s) => s.isMobileTimeControllerOpen,
  );
  const setMobileTimeControllerOpen = useUIStore(
    (s) => s.setMobileTimeControllerOpen,
  );
  const setTargetZoom = usePlanetStore((s) => s.setTargetZoom);
  const skyMode = useUIStore((s) => s.skyMode);
  const skyEngaged = useUIStore((s) => s.skyEngaged);
  const isFreeCam = useUIStore((s) => s.isFreeCam);
  const setSkyFov = useUIStore((s) => s.setSkyFov);
  const { handleToggleFreecam, handleToggleFullscreen, isFullscreen } =
    useSettingsActions();

  // Sky FOV zoom only while the sky camera is actually engaged, not in freecam.
  const skyZoomActive = skyMode && skyEngaged && !isFreeCam;

  // Orbit: +/- move targetZoom (unchanged). Sky: +/- move the shared sky FOV
  // target, the same clamp path the wheel and pinch use in Sky.
  const zoomIn = () => {
    if (skyZoomActive) {
      setSkyFov((prev) => prev - SKY_FOV_BUTTON_STEP);
      return;
    }
    setTargetZoom((prev) =>
      Math.max(prev - prev * ZOOM_BUTTON_MULTIPLIER, MIN_ZOOM),
    );
  };
  const zoomOut = () => {
    if (skyZoomActive) {
      setSkyFov((prev) => prev + SKY_FOV_BUTTON_STEP);
      return;
    }
    setTargetZoom((prev) =>
      Math.min(prev + prev * ZOOM_BUTTON_MULTIPLIER, MAX_ZOOM),
    );
  };

  const collapsed = isVisible
    ? `opacity-100 translate-x-0 ${isFreeCam ? "pointer-events-none" : "pointer-events-auto"}`
    : "opacity-0 translate-x-4 pointer-events-none";
  const hidden = !isVisible || isFreeCam;

  return (
    <div {...props}>
      {children}

      {/* Desktop: one tidy column on the right edge, options button pinned at
          the bottom so nothing leaves an empty grid cell. */}
      <div className="hidden lg:flex flex-col items-end gap-2">
        <div
          inert={hidden}
          aria-hidden={hidden}
          className={`flex flex-col items-end gap-2 transition duration-300 ${collapsed}`}
        >
          <Button
            onClick={zoomIn}
            icon={<Icon src={plusIcon} alt="Zoom In" />}
          />
          <Button
            onClick={zoomOut}
            icon={<Icon src={minusIcon} alt="Zoom Out" />}
          />
          <Button
            onClick={() => handleToggleFreecam(false)}
            icon={<Icon src={freecamIcon} alt="Free Camera" />}
          />
          <Button
            onClick={() => handleToggleFullscreen(false)}
            icon={
              <Icon
                src={isFullscreen ? smallscreenIcon : fullscreenIcon}
                alt="Fullscreen"
              />
            }
          />
          <Button
            onClick={() => setIsFeedbackOpen(true)}
            icon={<Icon src={feedbackIcon} alt="Feedback" />}
          />
          <Button
            onClick={() => setIsInfoOpen(true)}
            icon={<Icon src={infoIcon} alt="Info" />}
          />
        </div>
        <Button
          onClick={() => setIsVisible((prev) => !prev)}
          icon={
            <Icon
              src={optionsIcon}
              alt="Options"
              className={`transition duration-300 ${isVisible ? "rotate-0" : "rotate-180"}`}
            />
          }
        />
      </div>

      {/* Mobile: same single-column idea with the time toggle instead of the
          desktop-only camera/fullscreen/feedback/info buttons. */}
      <div className="lg:hidden flex flex-col items-end gap-1">
        <div
          inert={hidden}
          aria-hidden={hidden}
          className={`flex flex-col items-end gap-1 transition duration-300 ${collapsed}`}
        >
          <Button
            onClick={zoomIn}
            icon={<Icon src={plusIcon} alt="Zoom In" />}
          />
          <Button
            onClick={zoomOut}
            icon={<Icon src={minusIcon} alt="Zoom Out" />}
          />
          <Button
            onClick={() =>
              setMobileTimeControllerOpen(!isMobileTimeControllerOpen)
            }
            icon={<Icon src={timeIcon} alt="Time Settings" />}
          />
        </div>
        <Button
          onClick={() => setIsVisible((prev) => !prev)}
          icon={
            <Icon
              src={optionsIcon}
              alt="Options"
              className={`transition duration-300 ${isVisible ? "rotate-0" : "rotate-180"}`}
            />
          }
        />
      </div>
    </div>
  );
}

export default SettingsButtons;
