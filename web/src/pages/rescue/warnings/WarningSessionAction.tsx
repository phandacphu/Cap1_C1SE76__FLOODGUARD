import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";

export function WarningSessionAction() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        logout();
        navigate("/login", { replace: true });
      }}
    >
      Đăng nhập lại
    </button>
  );
}
