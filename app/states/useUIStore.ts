import { create } from "zustand";
import { getCameraInputOwner } from "../utils/cameraInput";
import { SKY_FOV_DEFAULT, SKY_FOV_MAX, SKY_FOV_MIN } from "../constants/ui";

interface UIStore {
  isLoading: boolean;
  setIsLoading: (val: boolean) => void;

  isFreeCam: boolean;
  setIsFreeCam: (val: boolean) => void;

  isFullscreen: boolean;
  setIsFullscreen: (val: boolean) => void;

  isUserIdle: boolean;
  setIsUserIdle: (val: boolean) => void;

  isVisible: boolean;
  setIsVisible: (val: boolean | ((prev: boolean) => boolean)) => void;

  isInfoOpen: boolean;
  setIsInfoOpen: (val: boolean) => void;

  isFeedbackOpen: boolean;
  setIsFeedbackOpen: (val: boolean) => void;

  showOrbits: boolean;
  setShowOrbits: (val: boolean) => void;

  showLabels: boolean;
  setShowLabels: (val: boolean) => void;

  showConstellations: boolean;
  setShowConstellations: (val: boolean) => void;

  showMinorBodies: boolean;
  setShowMinorBodies: (val: boolean) => void;

  showStarNames: boolean;
  setShowStarNames: (val: boolean) => void;

  showShadows: boolean;
  setShowShadows: (val: boolean) => void;

  // faintest star drawn (apparent magnitude); SkyView raises it on zoom
  starMagLimit: number;
  setStarMagLimit: (val: number) => void;

  skyMode: boolean;
  setSkyMode: (val: boolean) => void;
  skyEngaged: boolean;
  setSkyEngaged: (val: boolean) => void;
  observer: { lat: number; lon: number; source?: "gps" | "fallback" } | null;
  setObserver: (
    val: { lat: number; lon: number; source?: "gps" | "fallback" } | null,
  ) => void;

  // sky view facing direction (azimuth from north, altitude in degrees)
  skyViewAz: number;
  skyViewAlt: number;
  setSkyViewAngles: (az: number, alt: number) => void;
  // sky camera field-of-view target (degrees), shared by wheel and +/- buttons
  skyFov: number;
  setSkyFov: (val: number | ((prev: number) => number)) => void;
  skyAim: { az: number; alt: number; key: number } | null;
  setSkyAim: (az: number, alt: number) => void;
  // when set, the sky camera keeps following this body as the sim clock runs
  skyTrack: string | null;
  setSkyTrack: (name: string | null) => void;

  hapticEnabled: boolean;
  setHapticEnabled: (val: boolean) => void;

  isMobileMenuOpen: boolean;
  isMobileSearchOpen: boolean;
  isMobileTimeControllerOpen: boolean;

  setMobileMenuOpen: (val: boolean) => void;
  setMobileSearchOpen: (val: boolean) => void;
  setMobileTimeControllerOpen: (val: boolean) => void;
}

export const useUIStore = create<UIStore>((set) => ({
  isLoading: true,
  setIsLoading: (val) => set({ isLoading: val }),

  isFreeCam: false,
  setIsFreeCam: (val) =>
    set((state) =>
      val && getCameraInputOwner(state) === "sky" ? {} : { isFreeCam: val },
    ),

  isFullscreen: false,
  setIsFullscreen: (val) => set({ isFullscreen: val }),

  isUserIdle: false,
  setIsUserIdle: (val) => set({ isUserIdle: val }),

  isVisible: true,
  setIsVisible: (val) =>
    set((state) => ({
      isVisible: typeof val === "function" ? val(state.isVisible) : val,
    })),

  isInfoOpen: false,
  setIsInfoOpen: (val) => set({ isInfoOpen: val }),

  isFeedbackOpen: false,
  setIsFeedbackOpen: (val) => set({ isFeedbackOpen: val }),

  showOrbits: true,
  setShowOrbits: (val) => set({ showOrbits: val }),

  showLabels: true,
  setShowLabels: (val) => set({ showLabels: val }),

  showConstellations: true,
  setShowConstellations: (val) => set({ showConstellations: val }),

  showMinorBodies: true,
  setShowMinorBodies: (val) => set({ showMinorBodies: val }),

  showStarNames: true,
  setShowStarNames: (val) => set({ showStarNames: val }),

  showShadows: true,
  setShowShadows: (val) => set({ showShadows: val }),

  starMagLimit: 4.6,
  setStarMagLimit: (val) => set({ starMagLimit: val }),

  skyMode: false,
  setSkyMode: (val) => set({ skyMode: val }),
  skyEngaged: false,
  setSkyEngaged: (val) => set({ skyEngaged: val }),
  observer: null,
  setObserver: (val) => set({ observer: val }),

  skyViewAz: 180,
  skyViewAlt: 22,
  setSkyViewAngles: (az, alt) => set({ skyViewAz: az, skyViewAlt: alt }),
  skyFov: SKY_FOV_DEFAULT,
  setSkyFov: (val) =>
    set((state) => ({
      skyFov: Math.min(
        SKY_FOV_MAX,
        Math.max(
          SKY_FOV_MIN,
          typeof val === "function" ? val(state.skyFov) : val,
        ),
      ),
    })),
  skyAim: null,
  setSkyAim: (az, alt) => set({ skyAim: { az, alt, key: Date.now() } }),
  skyTrack: null,
  setSkyTrack: (name) => set({ skyTrack: name }),

  hapticEnabled: true,
  setHapticEnabled: (val) => set({ hapticEnabled: val }),

  isMobileSearchOpen: false,
  isMobileMenuOpen: false,
  isMobileTimeControllerOpen: false,

  setMobileMenuOpen: (val) =>
    set({ isMobileMenuOpen: val, isMobileSearchOpen: false }),
  setMobileSearchOpen: (val) =>
    set({ isMobileSearchOpen: val, isMobileMenuOpen: false }),
  setMobileTimeControllerOpen: (val) =>
    set({
      isMobileTimeControllerOpen: val,
      isMobileMenuOpen: false,
      isMobileSearchOpen: false,
    }),
}));
