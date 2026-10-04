import { useTranslation } from "react-i18next";
import type { CosmosObject } from "../utils/cosmos/events";

export type CosmosObjectText = { type: string; name: string; fact: string };

/**
 * Translated texts of a sky object: famous objects have their own name and fact,
 * distant galaxies show their catalogue name and a fact about their shape
 */
export const useCosmosObjectText = (
  object: CosmosObject | null,
): CosmosObjectText | null => {
  const { t } = useTranslation();
  if (!object) return null;

  if (object.key) {
    return {
      type: t(
        object.kind === "blackHole"
          ? "cosmos.types.blackHole"
          : object.key === "milkyWay"
            ? "cosmos.types.ourGalaxy"
            : "cosmos.types.galaxy",
      ),
      name: t(`cosmos.objects.${object.key}.name`),
      fact: t(`cosmos.objects.${object.key}.fact`),
    };
  }

  const shape = object.shape ?? "spiral";
  return {
    type: t(`cosmos.types.${shape}`),
    name: object.name ?? "",
    fact: t(`cosmos.generic.${shape}`),
  };
};
