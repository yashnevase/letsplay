/** Generate portable identifiers without relying on database sequences. */
import { ulid } from "ulid";

/** Allocate a sortable identifier. */
export const createId = () => ulid();
