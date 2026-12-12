import SearchClient from "../pages/loyalty/SearchClient";
import PlanViewer from "../pages/loyalty/PlanViewer";
import MyLoyaltyCard from "../pages/loyalty/MyLoyaltyCard";
import MyBookingsRequest from "../pages/myBookings/MyBookingsRequest";
import MyBookings from "../pages/myBookings/MyBookings";
import ServicesAndPrices from "../components/ServicesAndPrices";
import LoginAdmin from "../pages/admin/LoginAdmin";
import ClientManagement from "../pages/admin/manageClients";
import ScheduleView from "../pages/admin/manageAgenda";
import ProtectedRoute from "../components/ProtectedRoute";
import { JSX } from "react/jsx-runtime";
import AdminServices from "../pages/admin/manageServices";
import AdminEmployees from "../pages/admin/manageEmployees";
import OrganizationInfo from "../pages/admin/OrganizationInfo/index";
import EmployeeInfo from "../pages/account/EmployeeInfo";
import DailyCashbox from "../pages/account/DailyCashbox";
// import Booking from "../pages/onlineReservation/Booking";
import ReservationsList from "../pages/admin/manageReservation";
import Home from "../pages/Home";
import Location from "../pages/location/location";
import WhatsappMultiSession from "../pages/admin/manageWhatsapp";
import SuperadminManagement from "../pages/superadmin/SuperadminManagement";
import SuperadminOrganizationEdit from "../pages/superadmin/SuperadminOrganizationEdit";
import SuperadminOrganizations from "../pages/superadmin/SuperadminOrganizations";
import SuperadminLogin from "../pages/superadmin/SuperadminLogin";

import MyMembership from "../pages/admin/MyMembership";
import MultiBookingWizard from "../pages/onlineReservationMulti";
import AdminAnalyticsDashboard from "../pages/admin/analyticsDashboard";
import PublicCancelPage from "../pages/public/PublicCancelPage";
import PublicCancelClassPage from "../pages/public/PublicCancelClassPage";
import WhatsappTemplateEditor from "../pages/admin/WhatsappTemplateEditor";
import MembershipPlans from "../pages/public/MembershipPlans";
import CampaignList from "../pages/admin/campaigns/CampaignList";
import CampaignWizard from "../pages/admin/campaigns/CampaignWizard";
import CampaignDetail from "../pages/admin/campaigns/CampaignDetail";
import ManagePackages from "../pages/admin/managePackages";
import SignupPage from "../pages/public/SignupPage";
import ExchangePage from "../pages/public/ExchangePage";
import IngresarPage from "../pages/public/IngresarPage";
import RecoverAccessPage from "../pages/public/RecoverAccessPage";
import PaymentSuccess from "../pages/public/PaymentSuccess";
import PaddleCheckoutPage from "../pages/public/PaddleCheckoutPage";
import SuperadminPlans from "../pages/superadmin/SuperadminPlans";
import SuperadminAgents from "../pages/superadmin/SuperadminAgents";
import SuperadminAnnouncements from "../pages/superadmin/SuperadminAnnouncements";
import SuperadminFeatureRequests from "../pages/superadmin/SuperadminFeatureRequests";
import SuperadminAnalytics from "../pages/superadmin/SuperadminAnalytics";
import SuperadminChatbots from "../pages/superadmin/SuperadminChatbots";
import SuperadminOnboarding from "../pages/superadmin/SuperadminOnboarding";
import SuperadminImpactReports from "../pages/superadmin/SuperadminImpactReports";
import SuperadminWaInbox from "../pages/superadmin/SuperadminWaInbox";
import AuditLogPage from "../pages/admin/auditLog";
import NovedadesTabs from "../pages/admin/SystemUpdates/NovedadesTabs";
import ManageClasses from "../pages/admin/classes";
import InventoryPage from "../pages/admin/inventory";
import ClassBookingWizard from "../pages/public/ClassBookingPage";
import SetupWizard from "../pages/onboarding/SetupWizard";
import TermsAndConditionsPage from "../pages/public/TermsAndConditionsPage";
import PublicReservationPaymentPage from "../pages/public/PublicReservationPaymentPage";
import PublicReceiptPaymentPage from "../pages/public/PublicReceiptPaymentPage";
import ReceiptReviewPage from "../pages/admin/payments/ReceiptReviewPage";
import PublicPackagePurchasePage from "../pages/public/PublicPackagePurchasePage";
import PublicStorePage from "../pages/public/PublicStorePage";
import PublicProductDetailPage from "../pages/public/PublicProductDetailPage";
import StoreOrdersPage from "../pages/admin/storeOrders";
import PublicServiceDetailPage from "../pages/public/PublicServiceDetailPage";
import ProgramsCatalogPage from "../pages/public/ProgramsCatalogPage";
import ProgramDetailPage from "../pages/public/ProgramDetailPage";

const generalRoutes = [
  {
    path: "/",
    component: Home,
    MediaMetadata: {
      title: "Inicio",
      description: "Inicio de página.",
    },
  },
  {
    path: "/plans",
    component: MembershipPlans,
    MediaMetadata: {
      title: "Planes",
      description: "Elige y paga tu plan de membresía",
    },
  },
  {
    path: "/cancel",
    component: PublicCancelPage,
    MediaMetadata: {
      title: "Cancelar Reserva",
      description: "Cancelación de reserva o cita.",
    },
  },
  {
    path: "/reserva/pago",
    component: PublicReservationPaymentPage,
    MediaMetadata: {
      title: "Pago de reserva",
      description: "Confirmación del pago del depósito de tu reserva.",
    },
  },
  {
    path: "/pago/comprobante",
    component: PublicReceiptPaymentPage,
    MediaMetadata: {
      title: "Pago por transferencia",
      description: "Sube el comprobante de tu transferencia para confirmar el pago.",
    },
  },
  {
    path: "/cancelar-clase",
    component: PublicCancelClassPage,
    MediaMetadata: {
      title: "Cancelar Inscripción",
      description: "Cancelación de inscripción a clase.",
    },
  },
  {
    path: "/search-client",
    component: SearchClient,
    MediaMetadata: {
      title: "Buscar Cliente",
      description: "Búsqueda de cliente para el plan de fidelidad.",
    },
  },
  {
    path: "/mis-reservas",
    component: MyBookingsRequest,
    MediaMetadata: {
      title: "Mis reservas",
      description: "Consulta tus citas y clases.",
    },
  },
  {
    path: "/mis-reservas/:token",
    component: MyBookings,
    MediaMetadata: {
      title: "Mis reservas",
      description: "Tus próximas citas y clases.",
    },
  },
  {
    path: "/mi-tarjeta/:token",
    component: MyLoyaltyCard,
    MediaMetadata: {
      title: "Mi tarjeta de fidelidad",
      description: "Tu tarjeta de fidelidad: servicios, referidos y premios.",
    },
  },
  {
    path: "/plan-viewer",
    component: PlanViewer,
    MediaMetadata: {
      title: "Plan de fidelidad",
      description: "Visualización del plan de fidelidad del cliente.",
    },
  },
  {
    path: "/servicios-precios",
    component: ServicesAndPrices,
    MediaMetadata: {
      title: "Nuestros Servicios",
      description: "Consulta nuestros  en Galaxia Glamour.",
    },
  },
  {
    path: "/servicio/:id",
    component: PublicServiceDetailPage,
    MediaMetadata: {
      title: "Servicio",
      description: "Detalle de servicio, compartible por enlace.",
    },
  },
  {
    path: "/programas",
    component: ProgramsCatalogPage,
    MediaMetadata: {
      title: "Nuestros Programas",
      description: "Catálogo de programas y clases disponibles.",
    },
  },
  {
    path: "/programa/:id",
    component: ProgramDetailPage,
    MediaMetadata: {
      title: "Programa",
      description: "Detalle de programa, compartible por enlace.",
    },
  },
  // {
  //   path: "/online-reservation",
  //   component: Booking,
  //   MediaMetadata: {
  //     title: "Reserva en linea",
  //     description: "Reserva con nosotros rápido y facíl.",
  //   },
  // },

    {
    path: "/online-reservation",
    component: MultiBookingWizard,
    MediaMetadata: {
      title: "Reserva en linea",
      description: "Reserva con nosotros rápido y facíl.",
    },
  },
  {
    path: "/location",
    component: Location,
    MediaMetadata: {
      title: "Ubicación",
      description: "Ubicación en google maps.",
    },
  },
  {
    path: "/login-admin",
    component: LoginAdmin,
    MediaMetadata: {
      title: "Administrar clientes",
      description: "Administrar clientes en Galaxia Glamour.",
    },
  },
  {
    path: "/gestionar-clientes",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <ClientManagement {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Dashboard",
      description: "Dashboard de Galaxia Glamour.",
    },
  },
  {
    path: "/gestionar-agenda",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <ScheduleView {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Gestionar Agenda",
      description: "Gestiona la agenda de Galaxia Glamour.",
    },
  },
  {
    path: "/gestionar-reservas-online",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <ReservationsList {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Gestionar Reservas Online",
      description: "Gestiona las reservas de Galaxia Glamour.",
    },
  },
  {
    path: "/gestionar-pagos",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <ReceiptReviewPage {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Comprobantes de pago",
      description: "Revisa los comprobantes de pago por transferencia.",
    },
  },
  {
    path: "/pedidos",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <StoreOrdersPage {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Pedidos de la tienda",
      description: "Gestiona los pedidos de la tienda pública.",
    },
  },
  {
    path: "/gestionar-servicios",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <AdminServices {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Gestionar Servicios",
      description: "Gestiona los servicios de Galaxia Glamour.",
    },
  },
  {
    path: "/gestionar-profesionales",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <AdminEmployees {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Gestionar Profesionales",
      description: "Gestiona los profesionales de Galaxia Glamour.",
    },
  },
  {
    path: "/gestionar-paquetes",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <ManagePackages {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Gestionar Paquetes",
      description: "Gestiona los paquetes de sesiones.",
    },
  },
  {
    path: "/informacion-negocio",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <OrganizationInfo {...props} />
      </ProtectedRoute>
    ),
  },
  {
    path: "/informacion-profesional",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <EmployeeInfo {...props} />
      </ProtectedRoute>
    ),
  },
  {
    path: "/gestion-caja",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <DailyCashbox {...props} />
      </ProtectedRoute>
    ),
  },
  {
    path: "/inventario",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <InventoryPage {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Inventario",
      description: "Gestiona el inventario de productos y sus ventas.",
    },
  },
  {
    path: "/gestionar-whatsapp",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <WhatsappMultiSession {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Gestionar Profesionales",
      description: "Gestiona los profesionales de Galaxia Glamour.",
    },
  },
  {
    path: "/mensajes-whatsapp",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <WhatsappTemplateEditor {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Mensajes de WhatsApp",
      description: "Personaliza los mensajes automáticos de WhatsApp.",
    },
  },
    {
    path: "/analytics-dashboard",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <AdminAnalyticsDashboard {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Analiticas del negocio",
      description: "Ve analiticas del negocio",
    },
  },
  {
    path: "/my-membership",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <MyMembership {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Mi Membresía",
      description: "Ver detalles de tu membresía y plan",
    },
  },
  // Campaign routes
  {
    path: "/admin/campaigns",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <CampaignList {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Campañas de WhatsApp",
      description: "Gestiona tus campañas masivas de WhatsApp",
    },
  },
  {
    path: "/admin/campaigns/new",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <CampaignWizard {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Nueva Campaña",
      description: "Crea una nueva campaña de WhatsApp",
    },
  },
  {
    path: "/admin/campaigns/:campaignId",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <CampaignDetail {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Detalle de Campaña",
      description: "Ver detalles y métricas de campaña",
    },
  },

  // Public registration routes (app.agenditapp.com)
  {
    path: "/signup",
    component: SignupPage,
    MediaMetadata: {
      title: "Crear cuenta",
      description: "Crea tu cuenta en AgenditApp",
    },
  },
  {
    path: "/exchange",
    component: ExchangePage,
    MediaMetadata: {
      title: "Accediendo",
      description: "Configurando tu cuenta",
    },
  },
  // Botón "Ir a mi panel" del WhatsApp de bienvenida → login del subdominio
  {
    path: "/ingresar/:slug",
    component: IngresarPage,
    MediaMetadata: {
      title: "Ingresar",
      description: "Entrar al panel de tu negocio",
    },
  },
  // Recuperar el acceso del dueño sin contraseña (código por correo o WhatsApp)
  {
    path: "/recuperar-acceso",
    component: RecoverAccessPage,
    MediaMetadata: {
      title: "Recuperar acceso",
      description: "Entra a tu panel con un código",
    },
  },
  {
    // Checkout de Paddle (app.agenditapp.com, dominio aprobado en Paddle)
    path: "/pagar",
    component: PaddleCheckoutPage,
    MediaMetadata: {
      title: "Pagar plan",
      description: "Pago seguro de tu plan",
    },
  },
  {
    path: "/payment-success",
    component: PaymentSuccess,
    MediaMetadata: {
      title: "Pago exitoso",
      description: "Tu pago fue procesado correctamente",
    },
  },

  {
    path: "/configuracion-inicial",
    component: SetupWizard,
    MediaMetadata: {
      title: "Configuración inicial",
      description: "Configura tu negocio antes de comenzar.",
    },
  },

  {
    path: "/reservar-clase",
    component: ClassBookingWizard,
    MediaMetadata: {
      title: "Reservar Clase",
      description: "Reserva tu lugar en nuestras clases grupales.",
    },
  },

  {
    path: "/comprar-paquete",
    component: PublicPackagePurchasePage,
    MediaMetadata: {
      title: "Comprar Paquete",
      description: "Compra un paquete de sesiones y págalo en línea.",
    },
  },

  {
    path: "/tienda",
    component: PublicStorePage,
    MediaMetadata: {
      title: "Tienda",
      description: "Compra los productos del negocio y págalos en línea.",
    },
  },
  {
    path: "/tienda/producto/:id",
    component: PublicProductDetailPage,
    MediaMetadata: {
      title: "Producto",
      description: "Detalle de producto, compartible por enlace.",
    },
  },

  {
    path: "/terminos-condiciones",
    component: TermsAndConditionsPage,
    MediaMetadata: {
      title: "Términos y Condiciones",
      description: "Lee los términos y condiciones del negocio.",
    },
  },
  {
    path: "/gestionar-clases",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <ManageClasses {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Módulo de Clases",
      description: "Gestiona clases, salones, sesiones e inscripciones.",
    },
  },
  {
    path: "/historial-eliminaciones",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <AuditLogPage {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Historial de eliminaciones",
      description: "Registro de eliminaciones realizadas en la plataforma",
    },
  },
  {
    path: "/novedades",
    component: (props: JSX.IntrinsicAttributes) => (
      <ProtectedRoute>
        <NovedadesTabs {...props} />
      </ProtectedRoute>
    ),
    MediaMetadata: {
      title: "Novedades del sistema",
      description: "Últimas actualizaciones y mejoras de la plataforma.",
    },
  },

  // Superadmin routes
  {
    path: "/superadmin-login",
    component: SuperadminLogin,
    MediaMetadata: {
      title: "Acceso de plataforma",
      description: "Login de superadmin",
    },
  },
  {
    path: "/superadmin",
    component: (props: JSX.IntrinsicAttributes) => (
      <SuperadminManagement {...props} />
    ),
    MediaMetadata: {
      title: "Panel de Superadmin",
      description: "Administra organizaciones y membresías.",
    },
  },
  {
    path: "/superadmin/orgs",
    component: SuperadminOrganizations,
    MediaMetadata: {
      title: "Organizaciones",
      description: "Lista de organizaciones — Superadmin",
    },
  },
  {
    path: "/superadmin/planes",
    component: SuperadminPlans,
    MediaMetadata: {
      title: "Gestión de Planes",
      description: "Crea y edita los planes de la plataforma",
    },
  },
  {
    path: "/superadmin/agentes",
    component: SuperadminAgents,
    MediaMetadata: {
      title: "Agentes / Referidores",
      description: "Gestión de agentes y tracking de referidos",
    },
  },
  {
    path: "/superadmin/anuncios",
    component: SuperadminAnnouncements,
    MediaMetadata: {
      title: "Anuncios del sistema",
      description: "Gestiona las novedades visibles para los administradores",
    },
  },
  {
    path: "/superadmin/solicitudes",
    component: SuperadminFeatureRequests,
    MediaMetadata: {
      title: "Solicitudes de mejora",
      description: "Triage de pedidos de mejora enviados por las organizaciones",
    },
  },
  {
    path: "/superadmin/analiticas",
    component: SuperadminAnalytics,
    MediaMetadata: {
      title: "Analítica de plataforma",
      description: "Métricas globales de actividad, crecimiento y membresías de AgenditApp",
    },
  },
  {
    path: "/superadmin/chatbots",
    component: SuperadminChatbots,
    MediaMetadata: {
      title: "Analítica de chatbots IA",
      description: "Uso, conversión y costos de los asistentes IA de AgenditApp",
    },
  },
  {
    path: "/superadmin/activacion",
    component: SuperadminOnboarding,
    MediaMetadata: {
      title: "Funnel de activación",
      description: "Funnel de onboarding y conversión a pago por hito",
    },
  },
  {
    path: "/superadmin/impacto",
    component: SuperadminImpactReports,
    MediaMetadata: {
      title: "Reportes de impacto",
      description: "Valor que AgenditApp aportó a cada negocio desde su registro",
    },
  },
  {
    path: "/superadmin/whatsapp",
    component: SuperadminWaInbox,
    MediaMetadata: {
      title: "WhatsApp — Retargeting y soporte",
      description: "Conversaciones del número oficial de AgenditApp con dueños de organización",
    },
  },
  {
    path: "/superadmin/organizaciones/:id",
    component: (props: JSX.IntrinsicAttributes) => (
      <SuperadminOrganizationEdit {...props} />
    ),
    MediaMetadata: {
      title: "Editar Organización",
      description: "Edita todos los campos de una organización.",
    },
  },
];

export default generalRoutes;
