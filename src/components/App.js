import React, { Component } from 'react';
import Web3 from 'web3'
import './App.css';
import Marketplace from '../abis/Marketplace.json'
import Navbar from './Navbar'
import Main from './Main'

class App extends Component {
  formatTxError(error, fallbackMessage) {
    if (!error) return fallbackMessage
    const reason =
      (error.data && error.data.message) ||
      error.reason ||
      error.message ||
      fallbackMessage
    return reason.replace('Returned error: ', '').replace('VM Exception while processing transaction: ', '')
  }

  async componentDidMount() {
    const web3Loaded = await this.loadWeb3()
    if (web3Loaded) {
      await this.loadBlockchainData()
    }
  }

  async loadWeb3() {
    if (window.ethereum) {
      window.web3 = new Web3(window.ethereum)
      try {
        const chainId = await window.ethereum.request({ method: 'eth_chainId' })
        const supportedChainIds = ['0x539', '0x1691']
        if (!supportedChainIds.includes(chainId)) {
          const detected = parseInt(chainId, 16)
          const message = `MetaMask is connected to chainId ${detected} (${chainId}). Please connect MetaMask to Ganache on 127.0.0.1:8545 with chain ID 5777.`
          console.error('[App]', message)
          this.setState({ loading: false, errorMessage: message })
          window.alert(message)
          return false
        }

        await window.ethereum.request({ method: 'eth_requestAccounts' })
        if (window.ethereum.on) {
          window.ethereum.on('accountsChanged', (accounts) => {
            if (accounts && accounts.length > 0) {
              this.setState({ account: accounts[0], ready: false, loading: true })
              this.loadBlockchainData()
            } else {
              this.setState({ account: '', ready: false, loading: false, errorMessage: 'Please connect an Ethereum account.' })
            }
          })
          window.ethereum.on('chainChanged', () => {
            window.location.reload()
          })
        }
        return true
      } catch (error) {
        console.error('MetaMask connection error:', error)
        const message = 'Unable to connect to MetaMask. Please approve the connection and refresh the page.'
        this.setState({ loading: false, errorMessage: message })
        window.alert(message)
        return false
      }
    } else if (window.web3) {
      window.web3 = new Web3(window.web3.currentProvider)
      return true
    } else {
      const message = 'Non-Ethereum browser detected. You should consider trying MetaMask!'
      window.alert(message)
      this.setState({ loading: false, errorMessage: message })
      return false
    }
  }

  async loadBlockchainData() {
    try {
      const web3 = window.web3
      if (!web3) {
        const message = 'Web3 provider not found. Please open MetaMask or use a compatible browser.'
        window.alert(message)
        this.setState({ loading: false, errorMessage: message })
        return false
      }

      let accounts = []
    try {
      accounts = await window.ethereum.request({ method: 'eth_accounts' })
    } catch (error) {
      console.warn('eth_accounts request failed:', error)
    }

    if (!accounts || accounts.length === 0) {
      try {
        accounts = await window.ethereum.request({ method: 'eth_requestAccounts' })
      } catch (error) {
        console.warn('eth_requestAccounts fallback failed:', error)
      }
    }

    if (!accounts || accounts.length === 0) {
      const message = 'No Ethereum account found. Please unlock MetaMask or connect a Ganache account and refresh.'
      window.alert(message)
      this.setState({ loading: false, errorMessage: message })
      return false
    }

    const account = accounts[0]
    const balance = await web3.eth.getBalance(account)
    if (web3.utils.toBN(balance).isZero()) {
      const message = 'Selected account has zero ETH. Please switch MetaMask to a funded Ganache account and refresh the page.'
      console.warn('[App]', message)
      this.setState({ loading: false, errorMessage: message })
      return false
    }
    const networkId = await web3.eth.net.getId()

    console.info('[App] detected networkId:', networkId)
    console.info('[App] artifact networks:', Object.keys(Marketplace.networks))

    let networkData = Marketplace.networks[networkId]

    if (!networkData) {
      if (Marketplace.networks['1337']) networkData = Marketplace.networks['1337']
      else if (Marketplace.networks['5777']) networkData = Marketplace.networks['5777']
      else if (Marketplace.networks['1774886621158']) networkData = Marketplace.networks['1774886621158']
    }

    if (!networkData) {
      const detected = networkId
      const available = Object.keys(Marketplace.networks).join(', ')
      const message = `Contract not found: network ${detected} not in artifacts [${available}]. Please use Ganache on chainId 1337.`
      console.error('[App]', message)
      window.alert(message)
      this.setState({ loading: false, errorMessage: message })
      return false
    }

    const codeAtAddress = await web3.eth.getCode(networkData.address)
    if (!codeAtAddress || codeAtAddress === '0x' || codeAtAddress === '0x0') {
      const message = `No contract code found at ${networkData.address} on network ${networkId}. Run truffle migrate --reset on the active Ganache network, then refresh.`
      console.error('[App]', message)
      this.setState({ loading: false, errorMessage: message, ready: false })
      window.alert(message)
      return false
    }

    console.info('[App] using contract address:', networkData.address)
    const marketplace = new web3.eth.Contract(Marketplace.abi, networkData.address)
    const productCountRaw = await marketplace.methods.productCount().call()
    const productCount = parseInt(productCountRaw, 10) || 0
    console.info('[App] productCount from chain:', productCount)

    let products = []
    for (let i = 1; i <= productCount; i++) {
      const product = await marketplace.methods.products(i).call()
      const normalizedProduct = {
        ...product,
        owner: product.owner || product.seller || '',
        purchased: typeof product.purchased !== 'undefined' ? product.purchased : !!product.isSold
      }
      products.push(normalizedProduct)
    }

    this.setState({
      account,
      balance,
      marketplace,
      productCount,
      products,
      loading: false,
      ready: true,
      errorMessage: ''
    })
    return true
  } catch (error) {
      console.error('loadBlockchainData error:', error)
      const message = 'Unable to refresh blockchain data. Please check network and MetaMask connection.'
      this.setState({ loading: false, errorMessage: message })
      return false
    }
  }

  constructor(props) {
    super(props)
    this.state = {
      account: '',
      balance: '0',
      marketplace: null,
      productCount: 0,
      products: [],
      loading: true,
      ready: false,
      errorMessage: ''
    }

    this.createProduct = this.createProduct.bind(this)
    this.purchaseProduct = this.purchaseProduct.bind(this)
  }

  async createProduct(name, price) {
    if (!this.state.ready) {
      window.alert('The app is not ready yet. Please wait until the contract and account are fully loaded.')
      return
    }

    this.setState({ loading: true })
    try {
      const receipt = await this.state.marketplace.methods.createProduct(name, price).send({ from: this.state.account })
      console.info('[App] createProduct receipt:', receipt)
      const refreshed = await this.loadBlockchainData()
      if (!refreshed) {
        this.setState({ loading: false, errorMessage: 'Product created but app could not refresh data. Check console for details.' })
      }
    } catch (error) {
      console.error('Create product error:', error)
      this.setState({ loading: false })
      window.alert('Failed to create product: ' + error.message)
    }
  }

  async purchaseProduct(id, price) {
    if (!this.state.ready) {
      window.alert('The app is not ready yet. Please wait until the contract and account are fully loaded.')
      return
    }

    const web3 = window.web3
    const product = this.state.products.find((p) => p.id.toString() === id.toString())
    if (!product) {
      window.alert('This product was not found in the current app state. Please refresh and try again.')
      return
    }

    if ((product.owner || '').toLowerCase() === (this.state.account || '').toLowerCase()) {
      window.alert('You cannot buy your own product. Please switch MetaMask account and try again.')
      return
    }

    if (product.purchased) {
      window.alert('This product is already sold.')
      return
    }

    const balance = await web3.eth.getBalance(this.state.account)
    if (web3.utils.toBN(balance).lt(web3.utils.toBN(price))) {
      window.alert('Your selected MetaMask account has insufficient ETH for this purchase. Please switch to a funded Ganache account.')
      return
    }

    this.setState({ loading: true })
    const tx = this.state.marketplace.methods.purchaseProduct(id)
    tx.send({ from: this.state.account, value: price })
      .on('transactionHash', (hash) => {
        console.info('[App] purchaseProduct txHash:', hash)
      })
      .on('receipt', async (receipt) => {
        console.info('[App] purchaseProduct receipt received:', receipt)
        const refreshed = await this.loadBlockchainData()
        if (!refreshed) {
          this.setState({ loading: false, errorMessage: 'Purchase succeeded but app could not refresh data. Check console for details.' })
        }
      })
      .then((receipt) => {
        console.info('[App] purchaseProduct transaction then:', receipt)
      })
      .catch((error) => {
        console.error('Purchase error:', error)
        this.setState({ loading: false })
        const reason = this.formatTxError(error, 'Transaction reverted')
        window.alert('Failed to purchase product: ' + reason)
      })
  }

  render() {
    return (
      <div className="app-shell">
        <Navbar account={this.state.account} />
        <div className="container-fluid mt-5 app-body">
          <div className="row justify-content-center">
            <main role="main" className="col-12 d-flex justify-content-center">
              { this.state.loading
                ? <div id="loader" className="text-center"><p className="text-center">Loading...</p></div>
                : this.state.errorMessage || !this.state.ready
                  ? <div id="loader" className="text-center"><p className="text-center">{this.state.errorMessage || 'Marketplace initialization is still in progress. Please wait and try again.'}</p></div>
                  : <Main
                      ready={this.state.ready}
                      account={this.state.account}
                      products={this.state.products}
                      createProduct={this.createProduct}
                      purchaseProduct={this.purchaseProduct} />
              }
            </main>
          </div>
        </div>
      </div>
    );
  }
}

export default App;
