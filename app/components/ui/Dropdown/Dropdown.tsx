import { useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import DropdownItem from "./DropdownItem";
import useDropdownLogic from "@/app/hooks/useDropdownLogic";

interface DropdownProps {
  isOpen: boolean;
  options: string[];
  value: string;
  onSelect: (val: string) => void;
}

export default function Dropdown({
  isOpen,
  options,
  value,
  onSelect,
}: DropdownProps) {
  const { expandedOption, groupedBodies, setExpandedOption } =
    useDropdownLogic();

  const searchValue = value.toLowerCase();

  const filteredNodes = useMemo(() => {
    return options
      .map((option) => {
        const targetGroup = groupedBodies.find(
          (g) => g.planetName === option,
        );
        const isPlanetMatch = option
          .toLowerCase()
          .includes(searchValue);
        const matchingMoons = targetGroup
          ? targetGroup.moons.filter((m) =>
              m.toLowerCase().includes(searchValue),
            )
          : [];

        return {
          option,
          targetGroup,
          isPlanetMatch,
          matchingMoons,
          hasMoons: targetGroup && targetGroup.moons.length > 0,
        };
      })
      .filter(
        (node) => node.isPlanetMatch || node.matchingMoons.length > 0,
      );
  }, [options, searchValue, groupedBodies]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          data-refract="1.1" data-refract-bezel="26" data-refract-dispersion="0.02" data-refract-magnify="0.02"
          data-refract-blur="2.2"
          className="absolute z-50 top-[calc(100%+12px)] w-[calc(100dvw-32px)] -left-13 lg:w-full lg:left-0 flex flex-col glassmorphism glassmorphism-popover shadow-2xl overflow-hidden rounded-xl"
          onWheelCapture={(e) => e.stopPropagation()}
        >
          <div className="max-h-[40dvh] lg:max-h-80 overflow-y-auto custom-scrollbar p-3">
            {filteredNodes.length === 0 ? (
              <div className="p-3 text-center text-white/50 text-base">
                No bodies found...
              </div>
            ) : (
              filteredNodes.map(
                ({
                  option,
                  targetGroup,
                  isPlanetMatch,
                  matchingMoons,
                  hasMoons,
                }) => (
                  <DropdownItem
                    expandedOption={expandedOption}
                    hasMoons={hasMoons}
                    isPlanetMatch={isPlanetMatch}
                    matchingMoons={matchingMoons}
                    onSelect={onSelect}
                    option={option}
                    searchValue={searchValue}
                    setExpandedOption={setExpandedOption}
                    targetGroup={targetGroup}
                    key={option}
                  />
                ),
              )
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
