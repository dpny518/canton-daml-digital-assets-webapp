import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import './App.css';

// Use relative URL in browser - goes through proxy to Canton
const CANTON_URL = '';
const PACKAGE_ID = '2fa7fec894ed2f78a52c03d35cd2bbd283dd2f415fd6bf40510c50a6445bbd2b';

// Configure axios defaults
axios.defaults.headers.common['Content-Type'] = 'application/json';
axios.defaults.timeout = 10000;

function App() {
  const [parties, setParties] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [newPartyName, setNewPartyName] = useState('');
  const [selectedBank, setSelectedBank] = useState('EUR_Bank');
  const [selectedUser, setSelectedUser] = useState('');
  const [amount, setAmount] = useState('');
  const [transferringIOU, setTransferringIOU] = useState(null); // {contractId, fromParty}
  const [transferRecipient, setTransferRecipient] = useState('');

  const loadContracts = useCallback(async () => {
    try {
      if (parties.length === 0) {
        setContracts([]);
        return;
      }

      // Use a very large offset to get latest state, then handle OFFSET_AFTER_LEDGER_END gracefully
      let offset = "999999999";
      let payload = {
        filter: {
          filtersByParty: parties.reduce((acc, party) => {
            acc[party.party] = {
              cumulative: [{
                identifierFilter: {
                  TemplateFilter: {
                    value: {
                      templateId: `${PACKAGE_ID}:Iou:Iou`,
                      includeCreatedEventBlob: true
                    }
                  }
                }
              }]
            };
            return acc;
          }, {})
        },
        verbose: true,
        activeAtOffset: offset
      };

      try {
        const response = await axios.post(`${CANTON_URL}/v2/state/active-contracts`, payload);
        console.log('Active contracts response:', response.data);
        setContracts(response.data || []);
        setError('');
      } catch (innerError) {
        // If offset is after ledger end, it means there are no contracts yet (ledger is empty or before that offset)
        if (innerError.response?.data?.code === 'OFFSET_AFTER_LEDGER_END') {
          // Extract the actual ledger end from error and retry
          const ledgerEnd = innerError.response.data.cause?.match(/ledger end \((\d+)\)/)?.[1];
          if (ledgerEnd) {
            payload.activeAtOffset = ledgerEnd;
            const retryResponse = await axios.post(`${CANTON_URL}/v2/state/active-contracts`, payload);
            console.log('Active contracts response (retry):', retryResponse.data);
            setContracts(retryResponse.data || []);
            setError('');
          } else {
            setContracts([]);
          }
        } else {
          throw innerError;
        }
      }
    } catch (error) {
      console.error('Error loading contracts:', error);
      if (error.response) {
        console.error('Response error:', error.response.data);
      }
      // Don't show error for contracts - it's okay if there are none
      setContracts([]);
      setError('');
    }
  }, [parties]);

  const loadTransfers = useCallback(async () => {
    try {
      if (parties.length === 0) {
        setTransfers([]);
        return;
      }

      // Use a very large offset to get latest state, then handle OFFSET_AFTER_LEDGER_END gracefully
      let offset = "999999999";
      let payload = {
        filter: {
          filtersByParty: parties.reduce((acc, party) => {
            acc[party.party] = {
              cumulative: [{
                identifierFilter: {
                  TemplateFilter: {
                    value: {
                      templateId: `${PACKAGE_ID}:Iou:IouTransfer`,
                      includeCreatedEventBlob: true
                    }
                  }
                }
              }]
            };
            return acc;
          }, {})
        },
        verbose: true,
        activeAtOffset: offset
      };

      try {
        const response = await axios.post(`${CANTON_URL}/v2/state/active-contracts`, payload);
        console.log('Active transfers response:', response.data);
        setTransfers(response.data || []);
      } catch (innerError) {
        // If offset is after ledger end, extract actual ledger end and retry
        if (innerError.response?.data?.code === 'OFFSET_AFTER_LEDGER_END') {
          const ledgerEnd = innerError.response.data.cause?.match(/ledger end \((\d+)\)/)?.[1];
          if (ledgerEnd) {
            payload.activeAtOffset = ledgerEnd;
            const retryResponse = await axios.post(`${CANTON_URL}/v2/state/active-contracts`, payload);
            console.log('Active transfers response (retry):', retryResponse.data);
            setTransfers(retryResponse.data || []);
          } else {
            setTransfers([]);
          }
        } else {
          throw innerError;
        }
      }
    } catch (error) {
      console.error('Error loading transfers:', error);
      setTransfers([]);
    }
  }, [parties]);

  const loadParties = async () => {
    try {
      setError('');
      const response = await axios.get('/v2/parties');
      if (response.data && response.data.partyDetails) {
        setParties(response.data.partyDetails);
      } else {
        setParties([]);
      }
    } catch (error) {
      console.error('Error loading parties:', error);
      setError('Cannot connect to Canton sandbox. Make sure it\'s running.');
    }
  };

  useEffect(() => {
    loadParties();
  }, []);

  useEffect(() => {
    loadContracts();
  }, [loadContracts]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers]);

  const createParty = async () => {
    if (!newPartyName) return;
    setLoading(true);
    setError('');
    try {
      await axios.post('/v2/parties', {
        partyIdHint: newPartyName,
        identityProviderId: ""
      });
      setNewPartyName('');
      await loadParties();
    } catch (error) {
      console.error('Error creating party:', error);
      setError(`Failed to create party: ${error.message}`);
    }
    setLoading(false);
  };

  const createBankParties = async () => {
    setLoading(true);
    setError('');
    try {
      const banksToCreate = [];

      // Check if EUR_Bank exists
      const eurBankExists = parties.some(p => p.party.includes('EUR_Bank'));
      if (!eurBankExists) {
        banksToCreate.push('EUR_Bank');
      }

      // Check if USD_Bank exists
      const usdBankExists = parties.some(p => p.party.includes('USD_Bank'));
      if (!usdBankExists) {
        banksToCreate.push('USD_Bank');
      }

      if (banksToCreate.length === 0) {
        setError('Both bank parties already exist!');
        setLoading(false);
        return;
      }

      // Create the banks
      for (const bankName of banksToCreate) {
        await axios.post('/v2/parties', {
          partyIdHint: bankName,
          identityProviderId: ""
        });
        console.log(`Created ${bankName}`);
      }

      await loadParties();
      setError('');
    } catch (error) {
      console.error('Error creating bank parties:', error);
      setError(`Failed to create bank parties: ${error.message}`);
    }
    setLoading(false);
  };

  const issueIOU = async () => {
    if (!selectedUser || !amount) return;
    setLoading(true);
    setError('');

    const bankParty = parties.find(p => p.party.includes(selectedBank))?.party;
    const userParty = parties.find(p => p.party.includes(selectedUser))?.party;

    if (!bankParty || !userParty) {
      setError('Bank or user party not found');
      setLoading(false);
      return;
    }

    const currency = selectedBank === 'EUR_Bank' ? 'EUR' : 'USD';

    try {
      const payload = {
        commands: {
          commands: [{
            CreateAndExerciseCommand: {
              templateId: `${PACKAGE_ID}:Iou:Iou`,
              createArguments: {
                issuer: bankParty,
                owner: bankParty,
                currency: currency,
                amount: amount,
                observers: []
              },
              choice: "Iou_Transfer",
              choiceArgument: {
                newOwner: userParty
              }
            }
          }],
          userId: `${selectedBank.toLowerCase()}-user`,
          commandId: `issue-${currency.toLowerCase()}-${Date.now()}`,
          actAs: [bankParty]
        }
      };

      console.log('Submitting IOU payload:', JSON.stringify(payload, null, 2));
      const response = await axios.post('/v2/commands/submit-and-wait-for-transaction', payload);
      console.log('IOU issued successfully:', response.data);
      console.log('Events:', response.data.transaction.events);

      await loadContracts();
      await loadTransfers();
      setAmount('');
      setError('');
    } catch (error) {
      console.error('Error issuing IOU:', error);
      if (error.response) {
        console.error('Error response:', error.response.data);
        setError(`Failed to issue IOU: ${JSON.stringify(error.response.data)}`);
      } else {
        setError(`Failed to issue IOU: ${error.message}`);
      }
    }
    setLoading(false);
  };

  const acceptTransfer = async (contractId, newOwner) => {
    setLoading(true);
    setError('');

    try {
      const payload = {
        commands: {
          commands: [{
            ExerciseCommand: {
              templateId: `${PACKAGE_ID}:Iou:IouTransfer`,
              contractId: contractId,
              choice: "IouTransfer_Accept",
              choiceArgument: {}
            }
          }],
          userId: `${getPartyName(newOwner).toLowerCase()}-user`,
          commandId: `accept-transfer-${Date.now()}`,
          actAs: [newOwner]
        }
      };

      console.log('Accepting transfer:', payload);
      const response = await axios.post('/v2/commands/submit-and-wait-for-transaction', payload);
      console.log('Transfer accepted:', response.data);

      await loadContracts();
      await loadTransfers();
      setError('');
    } catch (error) {
      console.error('Error accepting transfer:', error);
      if (error.response) {
        console.error('Error response:', error.response.data);
        setError(`Failed to accept transfer: ${JSON.stringify(error.response.data)}`);
      } else {
        setError(`Failed to accept transfer: ${error.message}`);
      }
    }
    setLoading(false);
  };

  const transferIOU = async (contractId, fromParty, toPartyName) => {
    setLoading(true);
    setError('');

    const toParty = parties.find(p => p.party.includes(toPartyName))?.party;

    if (!toParty) {
      setError('Recipient party not found');
      setLoading(false);
      return;
    }

    try {
      const payload = {
        commands: {
          commands: [{
            ExerciseCommand: {
              templateId: `${PACKAGE_ID}:Iou:Iou`,
              contractId: contractId,
              choice: "Iou_Transfer",
              choiceArgument: {
                newOwner: toParty
              }
            }
          }],
          userId: `${getPartyName(fromParty).toLowerCase()}-user`,
          commandId: `transfer-iou-${Date.now()}`,
          actAs: [fromParty]
        }
      };

      console.log('Transferring IOU:', payload);
      const response = await axios.post('/v2/commands/submit-and-wait-for-transaction', payload);
      console.log('IOU transferred successfully:', response.data);

      await loadContracts();
      await loadTransfers();
      setTransferringIOU(null);
      setTransferRecipient('');
      setError('');
    } catch (error) {
      console.error('Error transferring IOU:', error);
      if (error.response) {
        console.error('Error response:', error.response.data);
        setError(`Failed to transfer IOU: ${JSON.stringify(error.response.data)}`);
      } else {
        setError(`Failed to transfer IOU: ${error.message}`);
      }
    }
    setLoading(false);
  };

  const getPartyName = (partyId) => {
    return partyId.split('::')[0];
  };

  const getUserContracts = (userName) => {
    return contracts.filter(c =>
      c.contractEntry?.JsActiveContract?.createdEvent?.createArgument?.owner?.includes(userName)
    );
  };

  const getUserTransfers = (userName) => {
    return transfers.filter(t =>
      t.contractEntry?.JsActiveContract?.createdEvent?.createArgument?.newOwner?.includes(userName)
    );
  };

  const users = parties.filter(p => !p.party.includes('Bank') && !p.party.includes('sandbox'));

  const eurBankExists = parties.some(p => p.party.includes('EUR_Bank'));
  const usdBankExists = parties.some(p => p.party.includes('USD_Bank'));
  const banksExist = eurBankExists && usdBankExists;

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-4xl font-bold text-center mb-8 text-gray-800">
          Canton IOU Management System
        </h1>

        {/* Error Display */}
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
            <strong>Error:</strong> {error}
            <div className="mt-2 text-sm">
              <p>Make sure Canton sandbox is running:</p>
              <code className="bg-red-200 px-2 py-1 rounded">daml sandbox --json-api-port 7575</code>
            </div>
          </div>
        )}

        {/* Connection Status */}
        <div className="bg-white rounded-lg shadow-md p-4 mb-6">
          <div className="flex items-center justify-between">
            <span className="text-lg font-semibold">Connection Status:</span>
            <div className="flex items-center">
              <div className={`w-3 h-3 rounded-full mr-2 ${parties.length > 0 ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className={parties.length > 0 ? 'text-green-600' : 'text-red-600'}>
                {parties.length > 0 ? 'Connected' : 'Disconnected'}
              </span>
            </div>
          </div>
        </div>

        {/* Bank Setup Section */}
        {!banksExist && parties.length > 0 && (
          <div className="bg-yellow-50 border border-yellow-300 rounded-lg shadow-md p-6 mb-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h2 className="text-xl font-semibold mb-2 text-yellow-800">Setup Required: Bank Parties</h2>
                <p className="text-yellow-700 mb-3">
                  To issue IOUs, you need to create the bank parties (EUR_Bank and USD_Bank).
                </p>
                <div className="flex gap-2 text-sm">
                  <span className={eurBankExists ? 'text-green-600' : 'text-gray-500'}>
                    {eurBankExists ? '✓' : '○'} EUR_Bank
                  </span>
                  <span className={usdBankExists ? 'text-green-600' : 'text-gray-500'}>
                    {usdBankExists ? '✓' : '○'} USD_Bank
                  </span>
                </div>
              </div>
              <button
                onClick={createBankParties}
                disabled={loading}
                className="px-6 py-2 bg-yellow-600 text-white rounded-md hover:bg-yellow-700 disabled:opacity-50 whitespace-nowrap"
              >
                Create Bank Parties
              </button>
            </div>
          </div>
        )}

        {/* Create Party Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4">Create New Party</h2>
          <div className="flex gap-4">
            <input
              type="text"
              value={newPartyName}
              onChange={(e) => setNewPartyName(e.target.value)}
              placeholder="Enter party name (e.g., Alice, Bob)"
              className="flex-1 px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={createParty}
              disabled={loading || !newPartyName}
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
            >
              Create Party
            </button>
          </div>
        </div>

        {/* Issue IOU Section */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4">Issue IOU</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <select
              value={selectedBank}
              onChange={(e) => setSelectedBank(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              <option value="EUR_Bank">EUR Bank</option>
              <option value="USD_Bank">USD Bank</option>
            </select>
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            >
              <option value="">Select User</option>
              {users.map(user => (
                <option key={user.party} value={getPartyName(user.party)}>
                  {getPartyName(user.party)}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount"
              className="px-4 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={issueIOU}
              disabled={loading || !selectedUser || !amount}
              className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
            >
              Issue IOU
            </button>
          </div>
        </div>

        {/* Parties List */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4">Parties ({parties.length})</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {parties.map(party => (
              <div key={party.party} className="p-4 border border-gray-200 rounded-md">
                <h3 className="font-semibold text-lg">{getPartyName(party.party)}</h3>
                <p className="text-sm text-gray-600 break-all">{party.party}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Transfers */}
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4">Pending IOU Transfers</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {users.map(user => {
              const userTransfers = getUserTransfers(getPartyName(user.party));
              if (userTransfers.length === 0) return null;

              return (
                <div key={user.party} className="border border-orange-200 rounded-lg p-4 bg-orange-50">
                  <h3 className="text-xl font-semibold mb-3">{getPartyName(user.party)}</h3>
                  <div className="space-y-2">
                    {userTransfers.map(transfer => {
                      const args = transfer.contractEntry.JsActiveContract.createdEvent.createArgument;
                      const contractId = transfer.contractEntry.JsActiveContract.createdEvent.contractId;
                      return (
                        <div key={contractId} className="bg-white p-3 rounded border border-orange-300">
                          <div className="mb-2">
                            <span className="font-medium">{args.iou.amount} {args.iou.currency}</span>
                            <span className="text-sm text-gray-600 ml-2">from {getPartyName(args.iou.issuer)}</span>
                          </div>
                          <button
                            onClick={() => acceptTransfer(contractId, user.party)}
                            disabled={loading}
                            className="w-full px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 text-sm"
                          >
                            Accept Transfer
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          {users.every(user => getUserTransfers(getPartyName(user.party)).length === 0) && (
            <p className="text-gray-500 text-center">No pending transfers</p>
          )}
        </div>

        {/* User Balances */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-2xl font-semibold mb-4">User Balances</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {users.map(user => {
              const userContracts = getUserContracts(getPartyName(user.party));
              return (
                <div key={user.party} className="border border-gray-200 rounded-lg p-4">
                  <h3 className="text-xl font-semibold mb-3">{getPartyName(user.party)}</h3>
                  {userContracts.length === 0 ? (
                    <p className="text-gray-500">No IOUs</p>
                  ) : (
                    <div className="space-y-2">
                      {userContracts.map(contract => {
                        const args = contract.contractEntry.JsActiveContract.createdEvent.createArgument;
                        const contractId = contract.contractEntry.JsActiveContract.createdEvent.contractId;
                        const isTransferring = transferringIOU?.contractId === contractId;
                        const otherUsers = users.filter(u => u.party !== user.party);

                        return (
                          <div key={contractId} className="bg-gray-50 p-3 rounded border border-gray-200">
                            <div className="flex justify-between items-center mb-2">
                              <span className="font-medium">
                                {args.amount} {args.currency}
                              </span>
                              <span className="text-sm text-gray-600">
                                from {getPartyName(args.issuer)}
                              </span>
                            </div>

                            {isTransferring ? (
                              <div className="flex gap-2 mt-2">
                                <select
                                  value={transferRecipient}
                                  onChange={(e) => setTransferRecipient(e.target.value)}
                                  className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-purple-500"
                                >
                                  <option value="">Select recipient...</option>
                                  {otherUsers.map(u => (
                                    <option key={u.party} value={getPartyName(u.party)}>
                                      {getPartyName(u.party)}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => transferIOU(contractId, user.party, transferRecipient)}
                                  disabled={loading || !transferRecipient}
                                  className="px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700 disabled:opacity-50"
                                >
                                  Send
                                </button>
                                <button
                                  onClick={() => {
                                    setTransferringIOU(null);
                                    setTransferRecipient('');
                                  }}
                                  disabled={loading}
                                  className="px-3 py-1 bg-gray-400 text-white rounded text-sm hover:bg-gray-500"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setTransferringIOU({ contractId, fromParty: user.party })}
                                disabled={loading || otherUsers.length === 0}
                                className="w-full mt-2 px-3 py-1 bg-purple-600 text-white rounded text-sm hover:bg-purple-700 disabled:opacity-50"
                              >
                                {otherUsers.length === 0 ? 'No users to transfer to' : 'Transfer to User'}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {loading && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
            <div className="bg-white p-6 rounded-lg">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-center">Processing...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
