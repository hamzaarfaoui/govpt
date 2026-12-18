import auction from "./auction";
import COMMON from "./common";
import contact from "./contact";
import location from "./location";
import organization from "./organization";
import property from "./property";
import role from "./role";
import user from "./user";

export default {
  COMMON,
  USER: user,
  ORGANIZATION: organization,
  ROLE: role,
  LOCATION: location,
  AUCTION: auction,
  PROPERTY: property,
  CONTACT: contact,
  PERMISSIONS: {
    ...user.PERMISSIONS,
    ...organization.PERMISSIONS,
    ...role.PERMISSIONS,
    ...location.PERMISSIONS,
    ...auction.PERMISSIONS,
    ...property.PERMISSIONS,
    ...contact.PERMISSIONS,
  },
};