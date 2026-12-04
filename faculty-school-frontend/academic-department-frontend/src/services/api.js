import { runtimeConfig } from "../config/runtime";
import { createDepartmentApi } from "./departmentApi";

export const departmentApi = createDepartmentApi(runtimeConfig);