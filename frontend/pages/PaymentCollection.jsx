import React, { useState, useEffect } from "react";
import toast from "react-hot-toast";
import DataTable from "../components/DataTable";
import hondaLogo from '../assets/honda-logo.svg';
import ConfirmModal from '../components/ConfirmModal';
import Modal from "../components/Modal";
import SearchableDropdown from "../components/SearchableDropdown";
import { paymentCollectionApi } from "../api/paymentCollectionApi.js";
import { customerApi } from "../api/customerApi.js";
import { paymentModeApi } from "../api/paymentModeApi.js";
import { typeOfPaymentApi } from "../api/typeOfPaymentApi.js";
import { typeOfCollectionApi } from "../api/typeOfCollectionApi.js";
import { vehicleModelApi } from "../api/vehicleModelApi.js";
import { salesInvoiceApi } from "../api/salesInvoiceApi.js";
import { menuPermissionApi } from "../api/menuPermissionApi";
import { serviceJobCardApi } from "../api/serviceJobcard.js";
import { locationApi } from "../api/locationApi.js";
import PineLabsModal from "../components/PineLabsModal";
import Loader from "../components/Loader";

const getLocalDate = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().split("T")[0];
};

const PaymentCollection = ({ user }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [permissions, setPermissions] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [paymentModes, setPaymentModes] = useState([]);
  const [typeOfPayments, setTypeOfPayments] = useState([]);
  const [typeOfCollections, setTypeOfCollections] = useState([]);
  const [vehicleModels, setVehicleModels] = useState([]);
  const [locations, setLocations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [filteredPayments, setFilteredPayments] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [loadedCustomer, setLoadedCustomer] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [showDropdown, setShowDropdown] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [paymentToDelete, setPaymentToDelete] = useState(null);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [paymentToCancel, setPaymentToCancel] = useState(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [deletedPayments, setDeletedPayments] = useState([]);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);
  const [itemsPerPage] = useState(10);
  const [serviceJobCardInfo, setServiceJobCardInfo] = useState(null);
  const [formData, setFormData] = useState({
    date: getLocalDate(),
    recAmt: "",
    paymentType: "booking",
    paymentModeId: "",
    typeOfPaymentId: "",
    typeOfCollectionId: "",
    vehicleModelId: "",
    refNo: "",
    remarks: "",
  });
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newCustomerData, setNewCustomerData] = useState({
    name: "",
    contactNo: "",
    alternateMobile: "",
    address: "",
    pincode: "",
    location: "",
    status: "Walk in Customer",
    misCustomerId: "",
    leadNo: "",
    customerType: "",
    purpose: "",
    visitId: null,
    visitedAt: "",
    assignedExecutive: "",
  });
  const [misLookupLoading, setMisLookupLoading] = useState(false);
  const [salesInvoiceInfo, setSalesInvoiceInfo] = useState(null);
  const [isPineLabsModalOpen, setIsPineLabsModalOpen] = useState(false);
  const [pineLabsTxnId, setPineLabsTxnId] = useState(null);

  useEffect(() => {
    const loadAllData = async () => {
      setIsLoading(true);
      try {
        await Promise.all([
          fetchCustomers(),
          fetchPaymentModes(),
          fetchTypeOfPayments(),
          fetchTypeOfCollections(),
          fetchVehicleModels(),
          fetchPayments(),
          fetchPermissions(),
          fetchDeletedPayments(),
          fetchLocations()
        ]);
      } catch (error) {
        console.error("Error loading initial data:", error);
      } finally {
        setIsLoading(false);
      }
    };
    loadAllData();
  }, []);


  // Effect to prefill form when job card info is set
useEffect(() => {
  if (serviceJobCardInfo && !isEditMode) {
    const jc = serviceJobCardInfo;
    
    console.log("Job Card Data:", jc);
    
    // Get vehicle model - try multiple field names
    let vehicleModelValue = "";
    if (jc.vehicleDetails) {
      vehicleModelValue = jc.vehicleDetails;
    } else if (jc.vehicleModel) {
      vehicleModelValue = jc.vehicleModel;
    } else if (jc.modelName) {
      vehicleModelValue = jc.modelName;
    }
    
    console.log("Vehicle Model from Job Card:", vehicleModelValue);
    
    // Find matching vehicle model ID from master list
    let matchedModelId = "";
    if (vehicleModelValue && vehicleModels.length > 0) {
      const searchTerm = vehicleModelValue.toLowerCase();
      const matchedModel = vehicleModels.find((m) => {
        const modelName = m.model.toLowerCase();
        return (
          modelName === searchTerm ||
          modelName.includes(searchTerm) ||
          searchTerm.includes(modelName)
        );
      });
      matchedModelId = matchedModel ? matchedModel.id.toString() : "";
      console.log("Matched Vehicle Model:", matchedModel);
      console.log("Matched Model ID:", matchedModelId);
    }
    
    // Get service type name
    let serviceTypeName = "";
    if (jc.serviceType) {
      if (typeof jc.serviceType === 'string') {
        serviceTypeName = jc.serviceType;
      } else if (jc.serviceType.name) {
        serviceTypeName = jc.serviceType.name;
      }
    }
    
    setFormData((prev) => ({
      ...prev,
      refNo: jc.referenceNo || prev.refNo,
      vehicleModelId: matchedModelId || prev.vehicleModelId,
    }));
  }
}, [serviceJobCardInfo, vehicleModels, isEditMode]);
  const fetchPermissions = async () => {
    try {
      const perms = await menuPermissionApi.get();
      setPermissions(perms);
    } catch (error) {
      console.error('Failed to fetch permissions:', error);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".customer-dropdown")) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

 const fetchCustomers = async () => {
  try {
    const [customerData, invoiceData, jobCardData] = await Promise.all([
      customerApi.getAll(),
      salesInvoiceApi.getAll(),
      serviceJobCardApi.getAll() // Add this
    ]);
    
    const invoiceContacts = new Set(invoiceData.map(inv => inv.contactInfo));
    const jobCardContacts = new Set(jobCardData.map(jc => jc.mobileNumber));
    
    const invoicesByContact = {};
    invoiceData.forEach(inv => {
      if (!invoicesByContact[inv.contactInfo]) invoicesByContact[inv.contactInfo] = [];
      invoicesByContact[inv.contactInfo].push(inv);
    });

    const jobCardsByContact = {};
    jobCardData.forEach(jc => {
      if (!jobCardsByContact[jc.mobileNumber]) jobCardsByContact[jc.mobileNumber] = [];
      jobCardsByContact[jc.mobileNumber].push(jc);
    });

    const enrichedCustomerData = customerData.map(c => {
      const cInvoices = invoicesByContact[c.contactNo] || [];
      const cJobCards = jobCardsByContact[c.contactNo] || [];
      
      return {
        ...c,
        hasInvoice: invoiceContacts.has(c.contactNo),
        hasJobCard: jobCardContacts.has(c.contactNo),
        searchVRegNos: [
          ...cInvoices.map(inv => inv.vehicleRegNo),
          ...cJobCards.map(jc => jc.registrationNumber)
        ].filter(Boolean).map(n => n.toLowerCase()),
        searchJcNos: cJobCards.map(jc => jc.jobCardNumber).filter(Boolean).map(n => n.toLowerCase())
      };
    });

    const customerContacts = new Set(customerData.map(c => c.contactNo));
    const external = [];
    const seenContacts = new Set();
    
    // Customers only in Sales Invoice
    invoiceData.forEach(inv => {
      if (!customerContacts.has(inv.contactInfo) && !seenContacts.has(inv.contactInfo)) {
        const cInvoices = invoicesByContact[inv.contactInfo] || [];
        const cJobCards = jobCardsByContact[inv.contactInfo] || [];
        external.push({
          id: `inv-${inv.id}`,
          name: inv.customerName,
          contactNo: inv.contactInfo,
          address: inv.address || "N/A",
          isInvoice: true,
          invoiceData: inv,
          searchVRegNos: [
            ...cInvoices.map(i => i.vehicleRegNo),
            ...cJobCards.map(jc => jc.registrationNumber)
          ].filter(Boolean).map(n => n.toLowerCase()),
          searchJcNos: cJobCards.map(jc => jc.jobCardNumber).filter(Boolean).map(n => n.toLowerCase())
        });
        seenContacts.add(inv.contactInfo);
      }
    });

    // Customers only in Service Dealership Master
    jobCardData.forEach(jc => {
      if (!customerContacts.has(jc.mobileNumber) && !seenContacts.has(jc.mobileNumber)) {
        const cInvoices = invoicesByContact[jc.mobileNumber] || [];
        const cJobCards = jobCardsByContact[jc.mobileNumber] || [];
        external.push({
          id: `jc-${jc.id}`,
          name: jc.customerName || "Unknown",
          contactNo: jc.mobileNumber,
          address: "Imported from Service Master",
          isJobCard: true,
          jobCardData: jc,
          searchVRegNos: [
            ...cInvoices.map(i => i.vehicleRegNo),
            ...cJobCards.map(j => j.registrationNumber)
          ].filter(Boolean).map(n => n.toLowerCase()),
          searchJcNos: cJobCards.map(j => j.jobCardNumber).filter(Boolean).map(n => n.toLowerCase())
        });
        seenContacts.add(jc.mobileNumber);
      }
    });

    setCustomers([...enrichedCustomerData, ...external]);
  } catch (error) {
    console.error("Error fetching customers:", error);
  }
};
  const fetchPaymentModes = async () => {
    try {
      const data = await paymentModeApi.getAll();
      setPaymentModes(data.filter((mode) => mode.status === "Enable"));
    } catch (error) {
      console.error("Error fetching payment modes:", error);
    }
  };

  const fetchTypeOfPayments = async () => {
    try {
      const data = await typeOfPaymentApi.getAll();
      setTypeOfPayments(data);
    } catch (error) {
      console.error("Error fetching type of payments:", error);
    }
  };

  const fetchTypeOfCollections = async () => {
    try {
      const data = await typeOfCollectionApi.getAll();
      setTypeOfCollections(data.filter((type) => type.status === "Enable"));
    } catch (error) {
      console.error("Error fetching type of collections:", error);
    }
  };

  const fetchVehicleModels = async () => {
    try {
      const data = await vehicleModelApi.getAll();
      setVehicleModels(data.filter((model) => model.status === "Enable"));
    } catch (error) {
      console.error("Error fetching vehicle models:", error);
    }
  };

  const fetchLocations = async () => {
    try {
      const data = await locationApi.getAll();
      setLocations(data);
    } catch (error) {
      console.error("Error fetching locations:", error);
    }
  };

  const fetchPayments = async (page = currentPage, customerIdOverride = undefined, searchOverride = undefined) => {
    try {
      const cid = customerIdOverride !== undefined 
          ? (customerIdOverride === "new" ? null : customerIdOverride) 
          : (selectedCustomerId && selectedCustomerId !== "new" ? selectedCustomerId : null);
      
      const search = searchOverride !== undefined ? searchOverride : (cid ? "" : searchTerm);

      const response = await paymentCollectionApi.getAll(page, itemsPerPage, cid, search);
      if (!response || !Array.isArray(response.data)) {
        console.error('Invalid response format:', response);
        setPayments([]);
        setFilteredPayments([]);
        return;
      }
      const startIndex = (page - 1) * itemsPerPage;
      const formattedData = response.data.map((payment, index) => ({
        sNo: startIndex + index + 1,
        id: payment.id,
        date: payment.date,
        receiptNo: payment.receiptNo,
        custId: payment.customer.custId,
        name: payment.customer.name,
        contactNo: payment.customer.contactNo,
        address: payment.customer.address,
        location: payment.customer?.location || "N/A",
        recAmt: payment.recAmt,
        paymentType: payment.paymentType || "N/A",
        paymentMode: payment.paymentMode.paymentMode,
        typeOfPayment: payment.typeOfPayment?.typeOfMode || "N/A",
        typeOfCollection: payment.typeOfCollection?.typeOfCollect || "N/A",
        vehicleModel: payment.vehicleModel?.model || "N/A",
        enteredBy: payment.user?.username || "N/A",
        refNo: payment.refNo || "N/A",
        remarks: payment.remarks || "N/A",
        customerId: payment.customerId,
        paymentModeId: payment.paymentModeId,
        typeOfPaymentId: payment.typeOfPaymentId,
        typeOfCollectionId: payment.typeOfCollectionId,
        vehicleModelId: payment.vehicleModelId,
        cancelledAt: payment.cancelledAt,
        cancelledBy: payment.cancelledByUser?.username || null,
      }));
      setPayments(formattedData);
      setFilteredPayments(formattedData);
      setTotalPages(response.totalPages);
      setCurrentPage(response.page);
      setTotalEntries(response.total);
    } catch (error) {
      console.error("Error fetching payments:", error);
      setPayments([]);
      setFilteredPayments([]);
    }
  };

  const fetchDeletedPayments = async () => {
    try {
      const data = await paymentCollectionApi.getDeleted();
      const formattedData = data.map((payment, index) => ({
        sNo: index + 1,
        id: payment.id,
        date: payment.date,
        receiptNo: payment.receiptNo,
        custId: payment.customer.custId,
        name: payment.customer.name,
        contactNo: payment.customer.contactNo,
        address: payment.customer.address,
        location: payment.customer?.location || "N/A",
        recAmt: payment.recAmt,
        paymentType: payment.paymentType || "N/A",
        paymentMode: payment.paymentMode.paymentMode,
        typeOfPayment: payment.typeOfPayment?.typeOfMode || "N/A",
        typeOfCollection: payment.typeOfCollection?.typeOfCollect || "N/A",
        vehicleModel: payment.vehicleModel?.model || "N/A",
        enteredBy: payment.user?.username || "N/A",
        deletedBy: payment.deletedByUser?.username || "N/A",
        deletedAt: new Date(payment.deletedAt).toLocaleDateString('en-GB'),
        refNo: payment.refNo || "N/A",
        remarks: payment.remarks || "N/A",
        customerId: payment.customerId,
        paymentModeId: payment.paymentModeId,
        typeOfPaymentId: payment.typeOfPaymentId,
        typeOfCollectionId: payment.typeOfCollectionId,
        vehicleModelId: payment.vehicleModelId,
      }));
      setDeletedPayments(formattedData);
    } catch (error) {
      console.error("Error fetching deleted payments:", error);
    }
  };

  const handleLoadCustomer = () => {
    if (selectedCustomerId === "new") {
      setIsNewCustomer(true);
      setLoadedCustomer(null);
      fetchPayments(1, "new");
    } else if (selectedCustomerId) {
      const customer = customers.find(
        (c) => c.id === parseInt(selectedCustomerId)
      );
      setLoadedCustomer(customer || null);
      setIsNewCustomer(false);
      fetchPayments(1, selectedCustomerId);
    } else {
      setLoadedCustomer(null);
      setIsNewCustomer(false);
      fetchPayments(1, null);
    }
  };

  const handleSubmit = async (e, forcedPineLabsTxnId = null) => {
    if (e && e.preventDefault) e.preventDefault();

    if (isNewCustomer && !/^\d{10}$/.test(newCustomerData.contactNo)) {
      toast.error("Mobile number must be exactly 10 digits");
      return;
    }

    const selectedMode = paymentModes.find(m => m.id === parseInt(formData.paymentModeId));
    const selectedTypeOfMode = typeOfPayments.find(t => t.id === parseInt(formData.typeOfPaymentId));

    const isPineLabs = (selectedMode && (selectedMode.paymentMode.toLowerCase().includes('pos') || selectedMode.paymentMode.toLowerCase().includes('pine'))) ||
                       (selectedTypeOfMode && (selectedTypeOfMode.typeOfMode.toLowerCase().includes('pos') || selectedTypeOfMode.typeOfMode.toLowerCase().includes('pine')));
    const activePineLabsTxnId = forcedPineLabsTxnId || pineLabsTxnId;

    if (isPineLabs && parseFloat(formData.recAmt) < 1) {
      toast.error("Pine Labs transactions must be at least 1 Rs.");
      return;
    }

    if (isPineLabs && !activePineLabsTxnId && !isEditMode) {
      setIsPineLabsModalOpen(true);
      return;
    }

    setIsSubmitting(true);
    try {
      let customerId = loadedCustomer?.id;

      // Create new customer if needed
      if (isNewCustomer) {
        const newCustomer = await customerApi.create(newCustomerData);
        customerId = newCustomer.id;
        await fetchCustomers(); // Refresh customer list
      } else if (loadedCustomer && loadedCustomer.id) {
        const isFirstTimeEdit = payments.filter((p) => p.customerId === loadedCustomer.id).length === 0;
        const canEditRole = user?.role === 'CASHIER_SALES' || user?.role === 'DEVELOPER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN';
        if (isFirstTimeEdit && canEditRole) {
          const originalCustomer = customers.find((c) => c.id === loadedCustomer.id);
          if (
            originalCustomer &&
            (originalCustomer.name !== loadedCustomer.name ||
              originalCustomer.address !== loadedCustomer.address)
          ) {
            await customerApi.update(loadedCustomer.id, {
              name: loadedCustomer.name,
              contactNo: originalCustomer.contactNo,
              address: loadedCustomer.address,
            });
            await fetchCustomers();
          }
        }
      }

      const submitData = {
        date: formData.date,
        customerId: customerId,
        recAmt: parseFloat(formData.recAmt),
        paymentType: formData.paymentType,
        paymentModeId: parseInt(formData.paymentModeId),
        typeOfPaymentId: formData.typeOfPaymentId
          ? parseInt(formData.typeOfPaymentId)
          : undefined,
        typeOfCollectionId: formData.typeOfCollectionId
          ? parseInt(formData.typeOfCollectionId)
          : undefined,
        vehicleModelId: formData.vehicleModelId
          ? parseInt(formData.vehicleModelId)
          : undefined,
        enteredBy: user?.id,
        refNo: formData.refNo,
        remarks: formData.remarks,
        pineLabsTxnId: activePineLabsTxnId,

      };

      if (isEditMode) {
        await paymentCollectionApi.update(editingPayment.id, submitData);
        toast.success("Sales payment updated successfully!");
      } else {
        await paymentCollectionApi.create(submitData);
        toast.success("Sales payment created successfully!");
      }

      setIsPaymentModalOpen(false);
      setIsEditMode(false);
      setEditingPayment(null);
      setIsNewCustomer(false);
      setFormData({
        date: getLocalDate(),
        recAmt: "",
        paymentType: "booking",
        paymentModeId: "",
        typeOfPaymentId: "",
        typeOfCollectionId: "",
        vehicleModelId: "",
        refNo: "",
        remarks: "",
      });
      setNewCustomerData({
        name: "",
        contactNo: "",
        alternateMobile: "",
        address: "",
        pincode: "",
        location: "",
        status: "Walk in Customer",
        misCustomerId: "",
        leadNo: "",
        customerType: "",
        purpose: "",
        visitId: null,
        visitedAt: "",
        assignedExecutive: "",
      });
      setPineLabsTxnId(null);
      fetchPayments(1);
      setCurrentPage(1);
      if (showDeleted) fetchDeletedPayments();
    } catch (error) {
      toast.error("Error saving sales payment");
      console.error("Error saving sales payment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (payment) => {
    setIsEditMode(true);
    setEditingPayment(payment);
    const customer = customers.find((c) => c.id === payment.customerId);
    setLoadedCustomer(customer);
    setSelectedCustomerId(customer.id.toString());
    setFormData({
      date: new Date(payment.date).toISOString().split("T")[0],
      recAmt: payment.recAmt.toString(),
      paymentType: payment.paymentType || "booking",
      paymentModeId: payment.paymentModeId.toString(),
      typeOfPaymentId: payment.typeOfPaymentId?.toString() || "",
      typeOfCollectionId: payment.typeOfCollectionId?.toString() || "",
      vehicleModelId: payment.vehicleModelId?.toString() || "",
      refNo: payment.refNo || "",
      remarks: payment.remarks,
    });
    setIsPaymentModalOpen(true);
  };

  const handleDelete = async () => {
    try {
      await paymentCollectionApi.delete(paymentToDelete.id, user?.id);
      toast.success("Sales payment deleted successfully!");
      setIsDeleteModalOpen(false);
      setPaymentToDelete(null);
      fetchPayments(1);
      setCurrentPage(1);
      fetchDeletedPayments();
    } catch (error) {
      toast.error("Error deleting sales payment");
      console.error("Error deleting sales payment:", error);
    }
  };

  const handleRestore = async (payment) => {
    try {
      await paymentCollectionApi.restore(payment.id);
      toast.success("Sales payment restored successfully!");
      fetchPayments(1);
      setCurrentPage(1);
      fetchDeletedPayments();
    } catch (error) {
      toast.error("Error restoring sales payment");
      console.error("Error restoring sales payment:", error);
    }
  };

  const handleCancel = async () => {
    if (!paymentToCancel?.id) {
      toast.error("Invalid payment selected");
      return;
    }
    try {
      await paymentCollectionApi.cancel(paymentToCancel.id, user?.id);
      toast.success("Sales payment cancelled successfully!");
      setIsCancelModalOpen(false);
      setPaymentToCancel(null);
      fetchPayments(currentPage);
    } catch (error) {
      toast.error("Error cancelling sales payment");
      console.error("Error cancelling sales payment:", error);
    }
  };

  const handleClearAll = async () => {
    try {
      await paymentCollectionApi.clearAll();
      toast.success('All records cleared');
      setIsClearModalOpen(false);
      setPayments([]);
      setFilteredPayments([]);
      fetchPayments(1);
    } catch {
      toast.error('Error clearing records');
    }
  };

  const filteredTypeOfPayments = typeOfPayments.filter(
    (type) =>
      !formData.paymentModeId ||
      type.paymentModeId === parseInt(formData.paymentModeId)
  );

  const filteredCustomers = customers.filter(
    (customer) => {
      const term = searchTerm.toLowerCase();
      return (
        customer.name.toLowerCase().includes(term) ||
        (customer.contactNo && customer.contactNo.includes(searchTerm)) ||
        (customer.misCustomerId && customer.misCustomerId.toLowerCase().includes(term)) ||
        (customer.leadNo && customer.leadNo.toLowerCase().includes(term)) ||
        (customer.searchVRegNos && customer.searchVRegNos.some(v => v.includes(term))) ||
        (customer.searchJcNos && customer.searchJcNos.some(jc => jc.includes(term)))
      );
    }
  );

const handleCustomerSelect = (customer) => {
  if (customer === "new") {
    setSelectedCustomerId("new");
    setSearchTerm("+ Add New Customer");
    setIsNewCustomer(true);
    setLoadedCustomer(null);
    fetchPayments(1, "new");
    setSalesInvoiceInfo(null);
    setServiceJobCardInfo(null);
  } else if (customer.isInvoice) {
    setSelectedCustomerId("new");
    setSearchTerm(customer.name);
    setIsNewCustomer(true);
    setLoadedCustomer(null);
    setNewCustomerData({
      name: customer.name,
      contactNo: customer.contactNo,
      address: customer.address || "N/A",
      pincode: customer.pincode || "",
      status: "Imported from Invoice",
    });
    setSalesInvoiceInfo(customer.invoiceData);
    setServiceJobCardInfo(null);
    // Auto-fill vehicle model
    setFormData(prev => ({
      ...prev,
      vehicleModelId: vehicleModels.find(m => 
        customer.invoiceData.vehicleModel && 
        (m.model.toLowerCase() === customer.invoiceData.vehicleModel.toLowerCase() ||
         customer.invoiceData.vehicleModel.toLowerCase().includes(m.model.toLowerCase()) ||
         m.model.toLowerCase().includes(customer.invoiceData.vehicleModel.toLowerCase()))
      )?.id.toString() || prev.vehicleModelId
    }));
    fetchPayments(1, "new");
  } else if (customer.isJobCard) {
  setSelectedCustomerId("new");
  setSearchTerm(customer.name);
  setIsNewCustomer(true);
  setLoadedCustomer(null);
  setNewCustomerData({
    name: customer.name,
    contactNo: customer.contactNo,
    address: "Imported from Service Master Card",
    pincode: customer.pincode || "",
    status: "Service Dealer Customer",
  });
  setSalesInvoiceInfo(null);
  
  const jc = customer.jobCardData;
  setServiceJobCardInfo(jc);
  
  // Get vehicle model from job card
  let vehicleModelValue = "";
  if (jc.vehicleDetails) {
    vehicleModelValue = jc.vehicleDetails;
  } else if (jc.vehicleModel) {
    vehicleModelValue = jc.vehicleModel;
  }
  
  // Find matching vehicle model ID
  let matchedModelId = "";
  if (vehicleModelValue && vehicleModels.length > 0) {
    const searchTerm = vehicleModelValue.toLowerCase();
    const matchedModel = vehicleModels.find((m) => {
      const modelName = m.model.toLowerCase();
      return (
        modelName === searchTerm ||
        modelName.includes(searchTerm) ||
        searchTerm.includes(modelName)
      );
    });
    matchedModelId = matchedModel ? matchedModel.id.toString() : "";
  }
  
  // Set form data with vehicle model
  setFormData(prev => ({
    ...prev,
    vehicleModelId: matchedModelId || prev.vehicleModelId,
  }));
  
  fetchPayments(1, "new");
}else {
    setSelectedCustomerId(customer.id.toString());
    setSearchTerm(customer.name);
    setLoadedCustomer(customer);
    setIsNewCustomer(false);
    fetchPayments(1, customer.id);
    
    // Fetch sales invoice info for this customer
    salesInvoiceApi.getAll(customer.contactNo).then((results) => {
      const info = results.length > 0 ? results[0] : null;
      setSalesInvoiceInfo(info);
      if (info) {
        setFormData(prev => ({
          ...prev,
          vehicleModelId: vehicleModels.find(m => 
            info.vehicleModel && 
            (m.model.toLowerCase() === info.vehicleModel.toLowerCase() ||
             info.vehicleModel.toLowerCase().includes(m.model.toLowerCase()) ||
             m.model.toLowerCase().includes(info.vehicleModel.toLowerCase()))
          )?.id.toString() || prev.vehicleModelId
        }));
      }
    }).catch(() => setSalesInvoiceInfo(null));
    
   // Fetch service job card for this customer
serviceJobCardApi.getAll(customer.contactNo).then((results) => {
  const jc = results && results.length > 0 ? results[0] : null;
  setServiceJobCardInfo(jc);
  
  if (jc) {
    // Get vehicle model from job card
    let vehicleModelValue = "";
    if (jc.vehicleDetails) {
      vehicleModelValue = jc.vehicleDetails;
    } else if (jc.vehicleModel) {
      vehicleModelValue = jc.vehicleModel;
    }
    
    // Find matching vehicle model ID
    let matchedModelId = "";
    if (vehicleModelValue && vehicleModels.length > 0) {
      const searchTerm = vehicleModelValue.toLowerCase();
      const matchedModel = vehicleModels.find((m) => {
        const modelName = m.model.toLowerCase();
        return (
          modelName === searchTerm ||
          modelName.includes(searchTerm) ||
          searchTerm.includes(modelName)
        );
      });
      matchedModelId = matchedModel ? matchedModel.id.toString() : "";
    }
    
    setFormData(prev => ({
      ...prev,
      vehicleModelId: matchedModelId || prev.vehicleModelId,
    }));
  }
}).catch(() => setServiceJobCardInfo(null));
  }
  setShowDropdown(false);
};

  const numberToWords = (num) => {
    const ones = [
      "",
      "One",
      "Two",
      "Three",
      "Four",
      "Five",
      "Six",
      "Seven",
      "Eight",
      "Nine",
      "Ten",
      "Eleven",
      "Twelve",
      "Thirteen",
      "Fourteen",
      "Fifteen",
      "Sixteen",
      "Seventeen",
      "Eighteen",
      "Nineteen",
    ];
    const tens = [
      "",
      "",
      "Twenty",
      "Thirty",
      "Forty",
      "Fifty",
      "Sixty",
      "Seventy",
      "Eighty",
      "Ninety",
    ];

    if (num === 0) return "Zero";
    if (num < 20) return ones[num];
    if (num < 100)
      return (
        tens[Math.floor(num / 10)] + (num % 10 ? " " + ones[num % 10] : "")
      );
    if (num < 1000)
      return (
        ones[Math.floor(num / 100)] +
        " Hundred" +
        (num % 100 ? " " + numberToWords(num % 100) : "")
      );
    if (num < 100000)
      return (
        numberToWords(Math.floor(num / 1000)) +
        " Thousand" +
        (num % 1000 ? " " + numberToWords(num % 1000) : "")
      );
    if (num < 10000000)
      return (
        numberToWords(Math.floor(num / 100000)) +
        " Lakh" +
        (num % 100000 ? " " + numberToWords(num % 100000) : "")
      );
    return (
      numberToWords(Math.floor(num / 10000000)) +
      " Crore" +
      (num % 10000000 ? " " + numberToWords(num % 10000000) : "")
    );
  };

  const handlePrint = (payment) => {
    const currentUser = user;
    const printDate = new Date();
    const formattedDate = `${printDate
      .getDate()
      .toString()
      .padStart(2, "0")}-${(printDate.getMonth() + 1)
      .toString()
      .padStart(
        2,
        "0"
      )}-${printDate.getFullYear()} ${printDate.toLocaleTimeString("en-US", {
      hour12: true,
    })}`;

    const amountInWords =
      numberToWords(parseInt(payment.recAmt)) + " Rupees Only.";

    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      canvas.width = 120;
      canvas.height = 90;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, 120, 90);
      const logoDataUrl = canvas.toDataURL("image/png");

      const printContent = `
      <div style="width: 210mm; height: 297mm; font-family: Arial, sans-serif; font-size: 14px; padding: 20px; box-sizing: border-box;">
        <div style="border: 1px solid #000; padding: 20px; height: 100%; box-sizing: border-box;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 30px; border-bottom: 2px solid #000; padding-bottom: 25px;">
            <div style="flex: 1;">
              <h3 style="margin: 0; font-size: 28px; font-weight: bold; margin-bottom: 15px;">ANANDA MOTOWINGS PRIVATE LIMITED</h3>
              <p style="margin: 0; font-size: 16px; line-height: 1.6;">Sy no, 53/2 and 53/3, Carvan Compound, Hosur Road, 6th Mile,<br>Near Silk board Junction, Bomannahalli, Bengaluru,<br>Bengaluru Urban, Karnataka, 560068<br><strong>Contact No :</strong> +919071755550<br><strong>GSTIN:</strong> 29ABBCA7185M1Z2</p>
            </div>
            <div style="margin-left: 20px;">
              <img src="${logoDataUrl}" alt="Honda Logo" style="width: 120px; height: 90px;" />
            </div>
          </div>

          <div style="text-align: center; color: #000; background: white; padding: 15px; margin-bottom: 30px; font-size: 24px; border: 3px solid #000;">
            <strong>RECEIPT</strong>
          </div>
          
         <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 25px; font-size: 16px;">
  <!-- Row 1: Customer ID | Date -->
  <div style="padding: 2px 5px 2px 5px;"><strong>Customer ID:</strong> ${
    payment.custId
  }</div>
  <div style="padding: 2px 5px 2px 5px;"><strong>Date:</strong> ${new Date(
    payment.date
  ).toLocaleDateString("en-GB")}</div>
  
  <!-- Row 2: To | Receipt No -->
  <div style="padding: 2px 5px 2px 5px;"><strong>To:</strong> ${payment.name}</div>
  <div style="padding: 2px 5px 2px 5px;"><strong>Receipt No:</strong> ${
    payment.receiptNo
  }</div>
  
  <!-- Row 3: Address | Payment Towards -->
  <div style="padding: 2px 5px 2px 5px;"><strong>Address:</strong> ${
    payment.address || "N/A"
  }</div>
  <div style="padding: 2px 5px 2px 5px;"><strong>Payment Towards:</strong> ${
    payment.typeOfCollection || "N/A"
  }</div>
  
  <!-- Row 4: Mobile No | Vehicle Model -->
  <div style="padding: 2px 5px 2px 5px;"><strong>Mobile No:</strong> ${
    payment.contactNo
  }</div>
  <div style="padding: 2px 5px 2px 5px;"><strong>Vehicle Model:</strong> ${
    payment.vehicleModel || "N/A"
  }</div>
</div>
          
          <p style="margin: 25px 0; font-size: 16px;">We thankfully acknowledge the receipt of your payment towards for Collection - ${
            payment.typeOfCollection || "N/A"
          }
          </p>
          
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 30px; font-size: 16px;">
            <tr>
              <td style="border: 1px solid #000; padding: 10px; font-weight: bold; width: 50%;">Received Amount:</td>
              <td style="border: 1px solid #000; padding: 10px; font-weight: bold; width: 50%;">REMARKS</td>
            </tr>
            <tr>
              <td style="border: 1px solid #000; padding: 10px; text-align: center;">₹${
                payment.recAmt
              }<br>${amountInWords}</td>
              <td style="border: 1px solid #000; padding: 10px; text-align: center;">${
                payment.remarks || "N/A"
              }</td>
            </tr>
          </table>
          
          <div style="display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 16px;">
            <div><strong>Mode Of Payment:</strong> ${payment.paymentMode}</div>
            <div><strong>Customer Opting ${payment.paymentMode}</strong></div>
          </div>
          
          <div style="display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 16px;">
            <div><strong>Ref No:</strong> ${payment.refNo || "N/A"}</div>
            <div style="margin-top: 5px;">${
              payment.typeOfPayment || "N/A"
            }</div>
          </div>

          <div style="display: flex; justify-content: space-between; margin-bottom: 20px; font-size: 16px;">
            <div><strong>Payment Type:</strong> ${payment.paymentType || "N/A"}</div>
          </div>
          
          <div style="border: 1px solid #000; padding: 15px; margin-bottom: 30px; font-size: 14px;">
            <div>Issued Subject to Realisation of Cheque.</div>
            <div>Price ruling at the time of delivery will be charged.</div>
            <div>Any refund through cheques only within 25 working days.</div>
            <div>Subject To BANGALORE Jurisdiction.</div>
          </div>
          
          <div style="text-align: right; margin-bottom: 40px; margin-top: 20px; font-size: 16px;">
            <strong>Received and Verified By</strong>
          </div>
          
          <div style="text-align: right; margin-bottom: 20px;">
            <div style="margin-top: 60px; font-size: 16px;"><strong>Authorised Signatory with Seal</strong></div>
          </div>
          
          <div style="font-size: 10px; text-align: center; border-top: 1px solid #000; padding-top: 10px; margin-top: 20px;">
            <strong>Entered by:</strong> ${
              payment.enteredBy
            } &nbsp;&nbsp; <strong>Printed by:</strong> ${
        currentUser?.username || "N/A"
      } &nbsp;&nbsp; <strong>Printed on:</strong> ${formattedDate}
          </div>
        </div>
      </div>
      `;

      const printWindow = window.open("", "_blank");
      printWindow.document.write(`
        <html>
          <head>
            <title>Sales Payment Receipt - ${payment.receiptNo}</title>
            <style>
              @page { size: A4; margin: 0; }
              body { margin: 0; padding: 0; }
            </style>
          </head>
          <body>
            ${printContent}
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    };

    img.src = hondaLogo;
  };

  const columns = showDeleted ? [
    { header: "SNo", accessor: "sNo" },
    {
      header: "Date",
      accessor: "date",
      render: (value) => {
        const date = new Date(value);
        const day = date.getDate().toString().padStart(2, "0");
        const month = (date.getMonth() + 1).toString().padStart(2, "0");
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
      },
    },
    { header: "ReceiptNo", accessor: "receiptNo" },
    { header: "CustId", accessor: "custId" },
    { header: "Name", accessor: "name" },
    { header: "Amount", accessor: "recAmt" },
    { header: "Payment Type", accessor: "paymentType" },
    { header: "PaymentMode", accessor: "paymentMode" },
    { header: "Deleted By", accessor: "deletedBy" },
    { header: "Deleted At", accessor: "deletedAt" },
  ] : [
    { header: "SNo", accessor: "sNo" },
    {
      header: "Date",
      accessor: "date",
      render: (value) => {
        const date = new Date(value);
        const day = date.getDate().toString().padStart(2, "0");
        const month = (date.getMonth() + 1).toString().padStart(2, "0");
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
      },
    },
    { header: "ReceiptNo", accessor: "receiptNo" },
    { header: "CustId", accessor: "custId" },
    { header: "Name", accessor: "name" },
    { header: "Contact No", accessor: "contactNo" },
    { header: "Amount", accessor: "recAmt" },
    { header: "Payment Type", accessor: "paymentType" },
    { header: "PaymentMode", accessor: "paymentMode" },
    { header: "Type of Payment Mode", accessor: "typeOfPayment" },
    { header: "CollectionType", accessor: "typeOfCollection" },
    { header: "Vehicle Model", accessor: "vehicleModel" },
    { header: "Ref No", accessor: "refNo" },
    { header: "Remarks", accessor: "remarks" },
  ];

  const renderActions = (payment) => {
    if (showDeleted) {
      return permissions?.payment_collection?.sales?.restore ? (
        <button
          onClick={() => handleRestore(payment)}
          className="text-green-600 hover:underline"
        >
          Restore
        </button>
      ) : null;
    }
    if (payment.cancelledAt) {
      return <span className="text-red-600 font-semibold">CANCELLED</span>;
    }
    const handleView = (payment) => {
      setSelectedPayment(payment);
      setIsViewModalOpen(true);
    };

    return (
      <div className="flex gap-2">
        <button
          onClick={() => handleView(payment)}
          className="text-indigo-600 hover:underline"
        >
          View
        </button>
        {permissions?.payment_collection?.sales?.edit && (
          <button
            onClick={() => handleEdit(payment)}
            className="text-blue-600 hover:underline"
          >
            Edit
          </button>
        )}
        {permissions?.payment_collection?.sales?.delete && (
          <button
            onClick={() => {
              setPaymentToDelete(payment);
              setIsDeleteModalOpen(true);
            }}
            className="text-red-600 hover:underline"
          >
            Delete
          </button>
        )}
        {permissions?.payment_collection?.sales?.cancel && (
          <button
            onClick={() => {
              setPaymentToCancel(payment);
              setIsCancelModalOpen(true);
            }}
            className="text-orange-600 hover:underline"
          >
            Cancel
          </button>
        )}
        <button
          onClick={() => handlePrint(payment)}
          className="text-green-600 hover:underline"
        >
          Print
        </button>
      </div>
    );
  };

  return (
    <div className="p-3 sm:p-4 md:p-6 space-y-4 md:space-y-6">
      {isLoading ? (
        <Loader message="Loading Payment Data..." />
      ) : (
        <>
          <div className="flex justify-between items-center">
            <h1 className="text-xl sm:text-2xl font-bold text-brand-text-primary">
              Sales Payment Collection
            </h1>
            <div className="flex gap-2">
              {(user?.username === 'ROOT' && user?.role === 'SUPER_ADMIN') && (
                <button
                  onClick={() => setIsClearModalOpen(true)}
                  className="px-4 py-2 rounded-lg font-medium bg-red-600 text-white hover:bg-red-700"
                >
                  Clear All Data
                </button>
              )}
              {permissions?.payment_collection?.sales?.view_deleted && (
              <button
                onClick={() => {
                  setShowDeleted(!showDeleted);
                  if (!showDeleted) fetchDeletedPayments();
                }}
                className={`px-4 py-2 rounded-lg font-medium ${
                  showDeleted
                    ? "bg-gray-500 text-white hover:bg-gray-600"
                    : "bg-orange-600 text-white hover:bg-orange-700" 
                }`}
              >
                {showDeleted ? "Show Active" : "Show Trash"}
              </button>
            )}
            </div>
          </div>



          {!showDeleted && (
            <div className="bg-brand-surface p-3 sm:p-4 md:p-6 rounded-lg shadow-sm space-y-4 border border-brand-border">
              <div className="flex flex-col sm:flex-row items-end gap-4">
                <div className="flex-grow w-full">
                  <label className="text-sm font-medium text-brand-text-secondary mb-1 block">
                    Select Customer
                  </label>
                  <div className="relative customer-dropdown">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSearchTerm(val);
                        setShowDropdown(true);
                        setSelectedCustomerId("");
                        setLoadedCustomer(null);
                        
                        // We fetch right away when they type, matching backend records
                        fetchPayments(1, null, val);
                      }}
                      onFocus={() => setShowDropdown(true)}
                      placeholder="Search by name, mobile, MIS ID (BW-CUST...), Job Card No or Vehicle Reg No"
                      className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                    />
                    {showDropdown && (
                      <div className="absolute z-10 w-full bg-white border border-brand-border rounded-lg mt-1 max-h-60 overflow-y-auto shadow-lg">
                        {permissions?.payment_collection?.sales?.add_customer && (
                          <div
                            onClick={() => handleCustomerSelect("new")}
                            className="p-2 hover:bg-brand-hover cursor-pointer border-b border-brand-border font-medium text-green-600"
                          >
                            + Add New Customer
                          </div>
                        )}
                        {filteredCustomers.map((customer) => (
      <div
        key={customer.id}
        onClick={() => handleCustomerSelect(customer)}
        className="p-2 hover:bg-brand-hover cursor-pointer border-b border-brand-border last:border-b-0"
      >
        <div className="flex justify-between items-center gap-2 flex-wrap">
          <div className="font-medium">{customer.name}</div>
          <div className="flex flex-wrap gap-1">
            {customer.misCustomerId && (
              <span className="text-[10px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-mono font-bold">
                {customer.misCustomerId}
              </span>
            )}
            {(customer.isInvoice || customer.hasInvoice) && (
              <span className="text-[10px] bg-blue-100 text-blue-600 px-2 py-0.5 rounded-full font-bold uppercase">
                Invoice
              </span>
            )}
            {(customer.isJobCard || customer.hasJobCard) && (
              <span className="text-[10px] bg-green-100 text-green-600 px-2 py-0.5 rounded-full font-bold uppercase">
                Service DealerShip
              </span>
            )}
          </div>
        </div>
        <div className="text-sm text-brand-text-secondary">
          {customer.contactNo}
        </div>
      </div>
    ))}
                    {filteredCustomers.length === 0 &&
                      searchTerm &&
                      searchTerm !== "+ Add New Customer" && (
                        <div className="p-2 text-brand-text-secondary text-center">
                          No customers found
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {(loadedCustomer || isNewCustomer) && (
            <div className="border-t border-brand-border pt-4">
              {isNewCustomer ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm text-brand-text-secondary">
                        Name *
                      </label>
                      <input
                        type="text"
                        value={newCustomerData.name}
                        onChange={(e) =>
                          setNewCustomerData({
                            ...newCustomerData,
                            name: e.target.value,
                          })
                        }
                        className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-sm text-brand-text-secondary">
                        Mobile Number * {misLookupLoading && <span className="text-xs text-blue-600 ml-2">(Checking Ananda MIS...)</span>}
                      </label>
                      <input
                        type="text"
                        value={newCustomerData.contactNo}
                        onChange={async (e) => {
                          const numericValue = e.target.value.replace(/\D/g, "");
                          if (numericValue.length > 10) {
                            toast.error("Mobile number cannot exceed 10 digits");
                            return;
                          }
                          setNewCustomerData((prev) => ({
                            ...prev,
                            contactNo: numericValue,
                          }));
                          if (numericValue.length === 10) {
                            setMisLookupLoading(true);
                            const res = await customerApi.lookupAnandaMis(numericValue);
                            setMisLookupLoading(false);
                            if (res?.ok && res?.found && res?.customer) {
                              const mis = res.customer;
                              setNewCustomerData((prev) => ({
                                ...prev,
                                name: mis.name || prev.name,
                                contactNo: mis.mobile || numericValue,
                                alternateMobile: mis.alternate_mobile || "",
                                location: mis.area || prev.location,
                                address: prev.address || mis.area || "",
                                pincode: mis.pincode || prev.pincode,
                                misCustomerId: mis.customer_id || "",
                                leadNo: mis.lead_no || "",
                                customerType: mis.customer_type || "",
                                purpose: mis.purpose || "",
                                visitId: mis.visit_id ?? null,
                                visitedAt: mis.visited_at || "",
                                assignedExecutive: mis.sales_consultant || "",
                              }));
                              const matchedModel = mis.model
                                ? vehicleModels.find((m) =>
                                    m.model.toLowerCase().includes(mis.model.toLowerCase()) ||
                                    mis.model.toLowerCase().includes(m.model.toLowerCase())
                                  )
                                : null;
                              setFormData((prev) => ({
                                ...prev,
                                vehicleModelId: matchedModel ? matchedModel.id.toString() : prev.vehicleModelId,
                                refNo: mis.customer_id || prev.refNo,
                                remarks: mis.lead_no && prev.paymentType === "booking" ? mis.lead_no : prev.remarks,
                              }));
                              toast.success(`Ananda MIS customer found: ${mis.customer_id}`);
                            }
                          }
                        }}
                        className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                        placeholder="Enter 10 digit mobile number"
                        maxLength="10"
                        required
                      />
                      {newCustomerData.misCustomerId && (
                        <div className="mt-1 text-xs font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                          Ananda MIS ID: <strong>{newCustomerData.misCustomerId}</strong>
                          {newCustomerData.leadNo ? ` | Lead: ${newCustomerData.leadNo}` : ""}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm text-brand-text-secondary">
                        Address *
                      </label>
                      <textarea
                        value={newCustomerData.address}
                        onChange={(e) =>
                          setNewCustomerData({
                            ...newCustomerData,
                            address: e.target.value,
                          })
                        }
                        className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                        rows={2}
                        required
                      ></textarea>
                    </div>
                    <div>
                      <SearchableDropdown
                        label="Location"
                        value={newCustomerData.location || ""}
                        onChange={(value) => {
                          const selectedLoc = locations.find(loc => loc.officename === value);
                          setNewCustomerData(prev => ({ 
                            ...prev, 
                            location: value,
                            pincode: selectedLoc ? selectedLoc.pincode : prev.pincode 
                          }));
                        }}
                        options={locations.map(loc => ({
                          value: loc.officename,
                          label: `${loc.officename} - ${loc.district}`
                        }))}
                      />
                    </div>
                    <div>
                      <SearchableDropdown
                        label="Pincode"
                        value={newCustomerData.pincode || ""}
                        onChange={(value) => {
                          const selectedLoc = locations.find(loc => loc.pincode === value);
                          setNewCustomerData(prev => ({ 
                            ...prev, 
                            pincode: value,
                            location: selectedLoc && !prev.location ? selectedLoc.officename : prev.location 
                          }));
                        }}
                        options={Array.from(new Set(locations.map(loc => loc.pincode))).filter(Boolean).map(pincode => ({
                          value: pincode,
                          label: String(pincode)
                        }))}
                      />
                    </div>
                    <div>
                      <label className="text-sm text-brand-text-secondary">
                        Status
                      </label>
                      <select
                        value={newCustomerData.status}
                        onChange={(e) =>
                          setNewCustomerData({
                            ...newCustomerData,
                            status: e.target.value,
                          })
                        }
                        className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                      >
                        <option>Walk in Customer</option>
                        <option>Online Enquiry</option>
                      </select>
                    </div>
                    <div className="pt-2 flex justify-start gap-3">
                      {permissions?.payment_collection?.sales?.add && (
                        <button
                          onClick={() => {
                            setFormData(prev => ({ ...prev, date: getLocalDate() }));
                            setIsPaymentModalOpen(true);
                          }}
                          className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg"
                          disabled={
                            !newCustomerData.name ||
                            !newCustomerData.contactNo ||
                            !newCustomerData.address
                          }
                        >
                          Pay
                        </button>
                      )}
                      <button onClick={() => { setLoadedCustomer(null); setIsNewCustomer(false); setSearchTerm(''); setSelectedCustomerId(''); setSalesInvoiceInfo(null); setServiceJobCardInfo(null); }} className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-6 rounded-lg">
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {!(loadedCustomer && payments.filter(p => p.customerId === loadedCustomer.id).length === 0 && (user?.role === 'CASHIER_SALES' || user?.role === 'DEVELOPER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) && (
                    <div className="mb-4 p-3 bg-blue-50 border border-blue-200 text-blue-800 rounded-lg text-sm flex items-start gap-2">
                      <svg className="w-5 h-5 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                      <div>
                        <span className="font-semibold">Note: </span>
                        These details belong to an existing customer and cannot be edited from this page.
                      </div>
                    </div>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm text-brand-text-secondary">
                          CustId
                        </label>
                        <div className="mt-1 p-2 bg-brand-hover rounded-md text-brand-text-primary flex flex-wrap items-center justify-between gap-2">
                          <span>{loadedCustomer.custId}</span>
                          {loadedCustomer.misCustomerId && (
                            <span className="text-xs font-mono bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded border border-emerald-200 font-semibold">
                              MIS: {loadedCustomer.misCustomerId}
                            </span>
                          )}
                        </div>
                        {loadedCustomer.leadNo && (
                          <div className="mt-1 text-xs text-blue-700 font-mono">
                            Lead No: {loadedCustomer.leadNo}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="text-sm text-brand-text-secondary">
                          Name
                        </label>
                        {(loadedCustomer && payments.filter(p => p.customerId === loadedCustomer.id).length === 0 && (user?.role === 'CASHIER_SALES' || user?.role === 'DEVELOPER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) ? (
                          <input
                            type="text"
                            value={loadedCustomer.name || ''}
                            onChange={(e) => setLoadedCustomer({ ...loadedCustomer, name: e.target.value })}
                            className="w-full mt-1 bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                          />
                        ) : (
                          <div className="mt-1 p-2 bg-brand-hover rounded-md text-brand-text-primary">
                            {loadedCustomer.name}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="text-sm text-brand-text-secondary">
                          Mobile Number
                        </label>
                        <div className="mt-1 p-2 bg-brand-hover rounded-md text-brand-text-primary">
                          {loadedCustomer.contactNo}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm text-brand-text-secondary">
                          Address
                        </label>
                        {(loadedCustomer && payments.filter(p => p.customerId === loadedCustomer.id).length === 0 && (user?.role === 'CASHIER_SALES' || user?.role === 'DEVELOPER' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')) ? (
                          <textarea
                            value={loadedCustomer.address || ''}
                            onChange={(e) => setLoadedCustomer({ ...loadedCustomer, address: e.target.value })}
                            className="w-full mt-1 bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                            rows={2}
                          ></textarea>
                        ) : (
                          <div className="mt-1 p-2 bg-brand-hover rounded-md text-brand-text-primary">
                            {loadedCustomer.address}
                          </div>
                        )}
                      </div>
                      <div>
                        <label className="text-sm text-brand-text-secondary">
                          Location
                        </label>
                        <div className="mt-1 p-2 bg-brand-hover rounded-md text-brand-text-primary">
                          {loadedCustomer.location || 'N/A'}
                        </div>
                      </div>
                      <div>
                        <label className="text-sm text-brand-text-secondary">
                          Status
                        </label>
                        <div className="mt-1 p-2 bg-brand-hover rounded-md text-brand-text-primary">
                          {loadedCustomer.status}
                        </div>
                      </div>
                      <div className="pt-2 flex justify-start gap-3">
                        {permissions?.payment_collection?.sales?.add && (
                          <button
                            onClick={() => {
                              setFormData(prev => ({
                                ...prev,
                                date: getLocalDate(),
                                refNo: loadedCustomer?.misCustomerId || prev.refNo,
                                remarks: (prev.paymentType === 'booking' && loadedCustomer?.leadNo && !prev.remarks)
                                  ? loadedCustomer.leadNo
                                  : prev.remarks,
                              }));
                              setIsPaymentModalOpen(true);
                            }}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg"
                          >
                            Pay
                          </button>
                        )}
                        <button onClick={() => { setLoadedCustomer(null); setIsNewCustomer(false); setSearchTerm(''); setSelectedCustomerId(''); setSalesInvoiceInfo(null); setServiceJobCardInfo(null); }} className="bg-gray-200 hover:bg-gray-300 text-gray-800 font-bold py-2 px-6 rounded-lg">
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                  {salesInvoiceInfo && (
                    <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                      <h4 className="text-sm font-bold text-blue-900 mb-2">📋 Sales Invoice Information</h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
                        {salesInvoiceInfo.referenceNo && (
                          <div>
                            <span className="text-blue-700 font-medium">Reference No:</span>
                            <span className="ml-2 text-blue-900">{salesInvoiceInfo.referenceNo}</span>
                          </div>
                        )}
                        {salesInvoiceInfo.vehicleRegNo && (
                          <div>
                            <span className="text-blue-700 font-medium">Vehicle Reg No:</span>
                            <span className="ml-2 text-blue-900">{salesInvoiceInfo.vehicleRegNo}</span>
                          </div>
                        )}
                        {salesInvoiceInfo.vehicleModel && (
                          <div>
                            <span className="text-blue-700 font-medium">Vehicle Model:</span>
                            <span className="ml-2 text-blue-900">{salesInvoiceInfo.vehicleModel}</span>
                          </div>
                        )}
                        {salesInvoiceInfo.assignedTo && (
                          <div>
                            <span className="text-blue-700 font-medium">DSE:</span>
                            <span className="ml-2 text-blue-900">{salesInvoiceInfo.assignedTo}</span>
                          </div>
                        )}
                        {salesInvoiceInfo.actualDeliverDate && (
                          <div>
                            <span className="text-blue-700 font-medium">Delivery Date:</span>
                            <span className="ml-2 text-blue-900">{new Date(salesInvoiceInfo.actualDeliverDate).toLocaleDateString('en-GB')}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {serviceJobCardInfo && (
  <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
    <h4 className="text-sm font-bold text-green-900 mb-2">📋 Service DealerShip Customer Information</h4>
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
      <div>
        <span className="text-green-700 font-medium">Job Card No:</span>
        <span className="ml-2 text-green-900">
          {serviceJobCardInfo.jobCardNumber || "N/A"}
        </span>
      </div>
      <div>
        <span className="text-green-700 font-medium">Vehicle Reg No:</span>
        <span className="ml-2 text-green-900">
          {serviceJobCardInfo.registrationNumber || "N/A"}
        </span>
      </div>
      <div>
        <span className="text-green-700 font-medium">Vehicle Model:</span>
        <span className="ml-2 text-green-900">
          {serviceJobCardInfo.vehicleDetails || "N/A"}
        </span>
      </div>
      <div>
        <span className="text-green-700 font-medium">Service Type:</span>
        <span className="ml-2 text-green-900">
          {typeof serviceJobCardInfo.serviceType === 'object' 
            ? serviceJobCardInfo.serviceType?.name || "N/A"
            : serviceJobCardInfo.serviceType || "N/A"}
        </span>
      </div>
      <div>
        <span className="text-green-700 font-medium">Status:</span>
        <span className="ml-2 text-green-900">
          {serviceJobCardInfo.status || "N/A"}
        </span>
      </div>
    </div>
  </div>
)}
                </>
              )}
            </div>
          )}
        </div>
      )}

      <DataTable
        columns={columns}
        data={showDeleted ? deletedPayments : filteredPayments}
        actionButtons={renderActions}
        rowClassName={(row) => row.cancelledAt ? '!bg-red-100' : ''}
        pagination={!showDeleted ? {
          page: currentPage,
          limit: itemsPerPage,
          total: totalEntries,
          totalPages: totalPages,
          onPageChange: (page) => {
            setCurrentPage(page);
            fetchPayments(page);
          }
        } : undefined}
      />

      <Modal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        title={isEditMode ? "Edit Sales Payment" : "Sales Payment Entry"}
        maxWidth="max-w-4xl"
      >
        <form id="sales-payment-form" className="space-y-6" onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
            <div>
              <label className="block text-sm font-medium text-brand-text-secondary mb-1">
                Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) =>
                  setFormData({ ...formData, date: e.target.value })
                }
                className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                required
                disabled
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-brand-text-secondary mb-1">
                Received Amount <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.recAmt}
                onChange={(e) =>
                  setFormData({ ...formData, recAmt: e.target.value })
                }
                className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-brand-text-secondary mb-1">
                Payment Type <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.paymentType}
                onChange={(e) => setFormData({ ...formData, paymentType: e.target.value })}
                className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                required
              >
                <option value="booking">Booking</option>
                <option value="advance payment">Advance payment</option>
                <option value="final payment">Final payment</option>
              </select>
            </div>
            <SearchableDropdown
              label="Payment Mode"
              value={formData.paymentModeId}
              onChange={(value) => setFormData({ ...formData, paymentModeId: value, typeOfPaymentId: "" })}
              options={paymentModes.map(mode => ({ value: mode.id.toString(), label: mode.paymentMode }))}
              required
            />
            <SearchableDropdown
              label="Type of Payment Mode"
              value={formData.typeOfPaymentId}
              onChange={(value) => setFormData({ ...formData, typeOfPaymentId: value })}
              options={filteredTypeOfPayments.map(type => ({ value: type.id.toString(), label: type.typeOfMode }))}
            />
            <SearchableDropdown
              label="Type of Collection"
              value={formData.typeOfCollectionId}
              onChange={(value) => {
                const selectedType = typeOfCollections.find(type => type.id === parseInt(value));
                setFormData({ ...formData, typeOfCollectionId: value, vehicleModelId: selectedType?.disableVehicleModel ? "" : formData.vehicleModelId });
              }}
              options={typeOfCollections.map(type => ({ value: type.id.toString(), label: type.typeOfCollect }))}
            />
            {(() => {
              const selectedTypeOfCollection = typeOfCollections.find(
                (type) => type.id === parseInt(formData.typeOfCollectionId)
              );
              return !selectedTypeOfCollection?.disableVehicleModel && (
                <SearchableDropdown
                  label="Vehicle Model"
                  value={formData.vehicleModelId}
                  onChange={(value) => setFormData({ ...formData, vehicleModelId: value })}
                  options={vehicleModels.map(model => ({ value: model.id.toString(), label: model.model }))}
                />
              );
            })()}
            <div>
              <label className="block text-sm font-medium text-brand-text-secondary mb-1">
                Reference Number
              </label>
              <input
                type="text"
                value={formData.refNo}
                onChange={(e) =>
                  setFormData({ ...formData, refNo: e.target.value })
                }
                className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-brand-text-secondary mb-1">
                Remarks
              </label>
              <textarea
                value={formData.remarks}
                onChange={(e) =>
                  setFormData({ ...formData, remarks: e.target.value })
                }
                className="w-full bg-white border border-brand-border text-brand-text-primary rounded-lg p-2 focus:ring-brand-accent focus:border-brand-accent"
                rows={2}
              ></textarea>
            </div>
          </div>
          <div className="flex justify-end gap-4 pt-4">
            <button
              type="button"
              onClick={() => setIsPaymentModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-white hover:bg-brand-hover text-brand-text-secondary font-bold border border-brand-border"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-brand-accent hover:bg-brand-accent-hover text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {isEditMode ? "Updating..." : "Submitting..."}
                </>
              ) : (
                isEditMode ? "Update" : "Submit"
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Payment Details Modal */}
      <Modal isOpen={isViewModalOpen} onClose={() => setIsViewModalOpen(false)} title="Payment Details" maxWidth="max-w-4xl">
        {selectedPayment && (
          <div className="space-y-6">
            {/* Customer Information */}
            <div>
              <h3 className="text-lg font-semibold text-brand-text-primary border-b border-brand-border pb-2 mb-3">Customer Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Customer ID</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.custId}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Customer Name</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.name}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Contact Number</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.contactNo}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Address</label>
                  <div className="text-brand-text-primary">{selectedPayment.address}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Location</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.location || selectedPayment.customer?.location || 'N/A'}</div>
                </div>
              </div>
            </div>

            {/* Payment Information */}
            <div>
              <h3 className="text-lg font-semibold text-brand-text-primary border-b border-brand-border pb-2 mb-3">Payment Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Receipt No</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.receiptNo}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Date</label>
                  <div className="text-brand-text-primary font-medium">
                    {new Date(selectedPayment.date).toLocaleDateString('en-GB')}
                  </div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Payment Type</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.paymentType}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Received Amount</label>
                  <div className="text-brand-text-primary font-medium">₹{selectedPayment.recAmt}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Payment Mode</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.paymentMode}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Type of Payment</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.typeOfPayment || 'N/A'}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Type of Collection</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.typeOfCollection || 'N/A'}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Vehicle Model</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.vehicleModel || 'N/A'}</div>
                </div>
                <div>
                  <label className="text-xs text-brand-text-secondary uppercase">Reference Number</label>
                  <div className="text-brand-text-primary font-medium">{selectedPayment.refNo || 'N/A'}</div>
                </div>
                <div className="md:col-span-3">
                  <label className="text-xs text-brand-text-secondary uppercase">Remarks</label>
                  <div className="text-brand-text-primary">{selectedPayment.remarks || 'N/A'}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Confirm Delete"
      >
        <div className="space-y-4">
          <p className="text-brand-text-primary">
            Are you sure you want to delete sales payment{" "}
            <strong>{paymentToDelete?.receiptNo}</strong>?
          </p>
          <div className="flex justify-end gap-4">
            <button
              onClick={() => setIsDeleteModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-white hover:bg-brand-hover text-brand-text-secondary font-bold border border-brand-border"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        title="Confirm Cancel Payment"
      >
        <div className="space-y-4">
          <p className="text-brand-text-primary">
            Are you sure you want to cancel sales payment{" "}
            <strong>{paymentToCancel?.receiptNo}</strong>? The amount will be set to ₹0.
          </p>
          <div className="flex justify-end gap-4">
            <button
              onClick={() => setIsCancelModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-white hover:bg-brand-hover text-brand-text-secondary font-bold border border-brand-border"
            >
              No
            </button>
            <button
              onClick={handleCancel}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold"
            >
              Yes, Cancel Payment
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmModal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        onConfirm={handleClearAll}
        title="Confirm Clear All"
        message="Are you sure you want to delete ALL sales payment collection records? This action cannot be undone and will permanently erase the data."
        confirmText="Yes, Clear All"
      />

      <PineLabsModal
        isOpen={isPineLabsModalOpen}
        onClose={() => setIsPineLabsModalOpen(false)}
        amount={formData.recAmt}
        customerName={loadedCustomer ? loadedCustomer.name : newCustomerData.name}
        mobileNumber={loadedCustomer ? loadedCustomer.contactNo : newCustomerData.contactNo}
        referenceId={formData.refNo || salesInvoiceInfo?.invoiceNo || ''}
        createdBy={user?.id}
        machineType="sale"
        paymentMode={
          typeOfPayments.find(t => t.id === parseInt(formData.typeOfPaymentId))?.typeOfMode ||
          paymentModes.find(m => m.id === parseInt(formData.paymentModeId))?.paymentMode ||
          ''
        }
        onSuccess={(txId) => {
          setPineLabsTxnId(txId);
          setIsPineLabsModalOpen(false);
          // Auto-submit after successful POS transaction using the new transaction ID
          handleSubmit(null, txId);
        }}
      />
      </>
      )}
    </div>
  );
};

export default PaymentCollection;
