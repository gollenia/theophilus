Vite copies the CC0 data, license and 64px WebP icons from @ingredient-icons/core into public/build/ingredients. No network access is needed at runtime.

Before updating the package, run node scripts/update-ingredients.mjs to prepare the previous version. After pnpm updates the pinned dependency, run node scripts/update-ingredients.mjs public/build/ingredients and review the diff. Commit the updated ids.json, retired entries and their images alongside the lockfile. Never remap an existing ID to a different ingredient.

A clean build checks the package against ids.json. If the previous build is missing, rebuild the previous lockfile version in a separate directory and pass its public/build/ingredients path to the update script.
