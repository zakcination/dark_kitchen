-- CreateEnum
CREATE TYPE "IngredientCategory" AS ENUM ('INGREDIENT', 'DESSERT', 'PACKAGING');

-- AlterEnum
ALTER TYPE "ModifierType" ADD VALUE 'RADIO';

-- AlterTable
ALTER TABLE "Ingredient" ADD COLUMN     "category" "IngredientCategory" NOT NULL DEFAULT 'INGREDIENT',
ADD COLUMN     "supplier" TEXT;

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "prepTimeMin" INTEGER;
